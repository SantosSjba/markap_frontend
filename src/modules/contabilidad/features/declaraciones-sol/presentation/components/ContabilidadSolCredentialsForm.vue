<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { formatDateTime } from '@shared/utils/formatters'
import { isSecretsKeyMissing } from '../../domain/sol.rules'
import type { ContabilidadSolCredentialsDTO } from '../../domain/sol.types'
import { SECRETS_KEY_MISSING_MESSAGE, useContabilidadSaveSolCredentials } from '../composables/useContabilidadSol'

/**
 * Credenciales SOL (solo administradores). La clave se envía una vez y el servidor la guarda
 * cifrada (AES-256-GCM); nunca vuelve al navegador: solo se ve una máscara.
 */
const props = defineProps<{ credentials: ContabilidadSolCredentialsDTO | null; canAdmin: boolean }>()

const form = reactive({ solUser: '', solPassword: '', useSandbox: true, isActive: false })
const submitted = ref(false)
const secretsKeyMissing = ref(false)
const save = useContabilidadSaveSolCredentials()

watch(
  () => props.credentials,
  (c) => {
    if (!c) return
    form.solUser = c.solUser
    form.solPassword = ''
    form.useSandbox = c.useSandbox
    form.isActive = c.isActive
  },
  { immediate: true },
)

const reentry = computed(() => Boolean(props.credentials?.secretReentryRequired))
const errors = computed(() => ({
  solUser: form.solUser.trim() ? '' : 'Ingrese el usuario SOL',
  solPassword:
    reentry.value && !form.solPassword.trim() ? 'Vuelva a ingresar la clave SOL' : '',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function onSubmit() {
  submitted.value = true
  secretsKeyMissing.value = false
  if (Object.values(errors.value).some(Boolean) || !props.canAdmin) return
  try {
    await save.mutateAsync({
      solUser: form.solUser.trim(),
      solPassword: form.solPassword.trim() || undefined,
      useSandbox: form.useSandbox,
      isActive: form.isActive,
    })
    form.solPassword = ''
    submitted.value = false
  } catch (e) {
    secretsKeyMissing.value = isSecretsKeyMissing(e)
  }
}
</script>

<template>
  <BaseAlert v-if="!canAdmin" type="info" title="Solo administradores">
    Las credenciales SOL solo las ve y modifica un administrador de Contabilidad.
    Estado: {{ credentials?.hasSolPassword ? 'clave configurada' : 'sin clave configurada' }}.
  </BaseAlert>

  <form v-else class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="onSubmit">
    <div class="space-y-6 xl:col-span-2">
      <BaseAlert v-if="secretsKeyMissing" type="error" title="No se puede cifrar la clave">
        {{ SECRETS_KEY_MISSING_MESSAGE }}
      </BaseAlert>
      <BaseAlert v-if="reentry" type="warning" title="Vuelva a ingresar la clave SOL">
        Al activar el cifrado se eliminó la clave guardada anteriormente (no estaba cifrada). Ingrésela de nuevo para
        volver a usarla.
      </BaseAlert>
      <FormSectionCard
        title="Usuario y clave SOL"
        subtitle="SUNAT Operaciones en Línea"
        help="Se usan para preparar la carga en SOL. MARKAP no presenta declaraciones automáticamente."
      >
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormInput
            v-model="form.solUser"
            label="Usuario SOL"
            required
            autocomplete="off"
            :error="err('solUser')"
            help="Usuario secundario de SOL creado para la empresa (no el del representante legal, si es posible)."
          />
          <FormInput
            v-model="form.solPassword"
            type="password"
            label="Clave SOL"
            autocomplete="new-password"
            :error="err('solPassword')"
            :placeholder="credentials?.hasSolPassword ? `Guardada (${credentials.solPasswordHint ?? '••••••'})` : 'Ingrese la clave'"
            help="Déjela en blanco para conservar la guardada. Se envía una sola vez y se almacena cifrada: nadie puede volver a verla."
          />
        </div>
      </FormSectionCard>
      <FormSectionCard title="Uso" subtitle="Modo y estado">
        <div class="flex flex-col gap-4 sm:flex-row sm:gap-8">
          <FormCheckbox
            v-model="form.useSandbox"
            label="Modo de prueba"
            help="En modo de prueba los envíos solo se simulan. En cualquier caso MARKAP no presenta nada a SUNAT."
          />
          <FormCheckbox v-model="form.isActive" label="Credenciales activas" help="Desactívelas si ya no deben usarse sin borrarlas." />
        </div>
      </FormSectionCard>
    </div>
    <aside class="space-y-4 xl:sticky xl:top-24">
      <BaseCard class="block">
        <h3 class="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Estado</h3>
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between gap-2">
            <dt class="text-gray-600 dark:text-gray-300">Clave</dt>
            <dd>
              <Badge :variant="reentry ? 'warning' : credentials?.hasSolPassword ? 'success' : 'neutral'">
                {{ reentry ? 'Debe reingresarse' : credentials?.hasSolPassword ? 'Guardada cifrada' : 'Sin clave' }}
              </Badge>
            </dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-gray-600 dark:text-gray-300">RUC</dt>
            <dd class="font-mono">{{ credentials?.legalEntityRuc ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-gray-600 dark:text-gray-300">Actualizado</dt>
            <dd>{{ credentials?.updatedAt ? formatDateTime(credentials.updatedAt) : '—' }}</dd>
          </div>
        </dl>
        <p class="mt-3 text-xs text-gray-500 dark:text-gray-400">
          La clave se guarda cifrada (AES-256-GCM) con una llave del servidor y nunca se muestra; solo los administradores
          pueden cambiarla.
        </p>
      </BaseCard>
      <BaseButton type="submit" variant="primary" block icon="lucide:save" :loading="save.isPending.value" loading-text="Guardando...">
        Guardar credenciales
      </BaseButton>
    </aside>
  </form>
</template>
