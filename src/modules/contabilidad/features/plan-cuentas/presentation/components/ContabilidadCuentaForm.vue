<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import {
  CONTABILIDAD_ACCOUNT_TYPE_LABELS,
  CONTABILIDAD_ACCOUNT_TYPE_OPTIONS,
  accountLevelLabel,
  accountNatureLabel,
  chartVersionLabel,
  type ContabilidadAccountDTO,
  type CreateContabilidadAccountBody,
  type UpdateContabilidadAccountBody,
} from '../../domain/account.types'
import { PLAN_CUENTAS_HELP } from '../labels'
/**
 * ContabilidadCuentaForm — alta de subcuenta / edición de cuenta del PCGE.
 * Respeta las reglas del backend: el tipo se hereda del padre y una cuenta con
 * movimientos no cambia código, tipo ni condición de movimiento.
 */

const props = withDefaults(
  defineProps<{
    mode: 'create' | 'edit'
    account?: ContabilidadAccountDTO | null
    parent?: ContabilidadAccountDTO | null
    /** Cuentas 9x de movimiento para el destino analítico */
    destinationOptions: { value: string; label: string }[]
    formId: string
    variant?: 'page' | 'modal'
    canWrite?: boolean
    submitting?: boolean
  }>(),
  { account: null, parent: null, variant: 'modal', canWrite: true, submitting: false },
)

const emit = defineEmits<{
  submit: [payload: { create?: CreateContabilidadAccountBody; update?: UpdateContabilidadAccountBody }]
  cancel: []
}>()

const isModal = computed(() => props.variant === 'modal')
const frozen = computed(() => props.mode === 'edit' && Boolean(props.account?.hasMovements))

const form = reactive({
  code: '',
  name: '',
  accountType: '',
  isMovement: true,
  sortOrder: 0,
  analyticalDestinationCode: '',
  isActive: true,
})
const errors = reactive<{ code?: string; name?: string }>({})

watch(
  () => [props.mode, props.account, props.parent] as const,
  () => {
    if (props.mode === 'edit' && props.account) {
      const a = props.account
      Object.assign(form, {
        code: a.code,
        name: a.name,
        accountType: a.accountType,
        isMovement: a.isMovement,
        sortOrder: a.sortOrder,
        analyticalDestinationCode: a.analyticalDestinationCode ?? '',
        isActive: a.isActive,
      })
    } else if (props.parent) {
      Object.assign(form, {
        code: props.parent.code,
        name: '',
        accountType: props.parent.accountType,
        isMovement: true,
        sortOrder: 0,
        analyticalDestinationCode: '',
        isActive: true,
      })
    }
  },
  { immediate: true },
)

const typeOptions = CONTABILIDAD_ACCOUNT_TYPE_OPTIONS
const isExpense = computed(() => form.code.trim().startsWith('6'))
const level = computed(() => Math.max(form.code.trim().length - 1, 1))

const destinationSelectOptions = computed(() => [
  { value: '', label: 'Sin destino analítico' },
  ...props.destinationOptions,
])

function validate(): boolean {
  errors.code = undefined
  errors.name = undefined
  const code = form.code.trim()
  if (!/^\d+$/.test(code)) errors.code = 'El código solo puede contener dígitos.'
  else if (code.length > 8) errors.code = 'El código admite como máximo 8 dígitos.'
  else if (
    props.mode === 'create' &&
    props.parent &&
    (!code.startsWith(props.parent.code) || code.length !== props.parent.code.length + 1)
  ) {
    errors.code = `Debe ser el código de la cuenta padre (${props.parent.code}) más un dígito.`
  }
  if (!form.name.trim()) errors.name = 'El nombre es obligatorio.'
  return !errors.code && !errors.name
}

function onSubmit() {
  if (!validate()) return
  const destination = isExpense.value ? form.analyticalDestinationCode || null : null
  if (props.mode === 'create' && props.parent) {
    emit('submit', {
      create: {
        parentId: props.parent.id,
        code: form.code.trim(),
        name: form.name.trim(),
        isMovement: form.isMovement,
        sortOrder: Number(form.sortOrder) || 0,
        analyticalDestinationCode: destination,
      },
    })
    return
  }
  if (!props.account) return
  const body: UpdateContabilidadAccountBody = {
    name: form.name.trim(),
    sortOrder: Number(form.sortOrder) || 0,
    isActive: form.isActive,
  }
  if (isExpense.value || props.account.analyticalDestinationCode) body.analyticalDestinationCode = destination
  if (!frozen.value) {
    if (form.code.trim() !== props.account.code) body.code = form.code.trim()
    if (form.accountType !== props.account.accountType) body.accountType = form.accountType
    if (form.isMovement !== props.account.isMovement) body.isMovement = form.isMovement
  }
  emit('submit', { update: body })
}
</script>

<template>
  <form
    :id="formId"
    :class="isModal ? 'space-y-5' : 'grid grid-cols-1 items-start gap-6 xl:grid-cols-3'"
    novalidate
    @submit.prevent="onSubmit"
  >
    <div :class="isModal ? 'space-y-5' : 'space-y-6 xl:col-span-2'">
      <BaseAlert v-if="frozen" type="info" title="Cuenta con movimientos">
        {{ PLAN_CUENTAS_HELP.codeFrozen }}
      </BaseAlert>

      <FormSectionCard
        title="Identificación"
        :subtitle="parent ? `Subcuenta de ${parent.code} — ${parent.name}` : 'Código y nombre de la cuenta'"
      >
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormInput
            v-model="form.code"
            class="md:col-span-2"
            label="Código PCGE"
            :help="frozen ? PLAN_CUENTAS_HELP.codeFrozen : PLAN_CUENTAS_HELP.code"
            inputmode="numeric"
            maxlength="8"
            :disabled="frozen || !canWrite"
            :hint="frozen ? 'Bloqueado: la cuenta tiene asientos' : `Nivel: ${accountLevelLabel(level)}`"
            :error="errors.code"
            required
          />
          <FormInput
            v-model="form.name"
            class="md:col-span-4"
            label="Nombre de la cuenta"
            :help="PLAN_CUENTAS_HELP.name"
            placeholder="Ej. Cuentas corrientes operativas"
            :disabled="!canWrite"
            :error="errors.name"
            required
          />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Clasificación" subtitle="Tipo, naturaleza y uso en asientos">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormSelect
            v-model="form.accountType"
            label="Tipo de cuenta"
            :help="mode === 'create' ? PLAN_CUENTAS_HELP.typeInherited : frozen ? PLAN_CUENTAS_HELP.codeFrozen : PLAN_CUENTAS_HELP.type"
            :options="typeOptions"
            :disabled="mode === 'create' || frozen || !canWrite"
            :hint="mode === 'create' ? 'Heredado de la cuenta padre' : frozen ? 'Bloqueado: la cuenta tiene asientos' : undefined"
          />
          <div class="flex flex-col gap-2">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-400">Naturaleza</span>
            <div class="flex h-11 items-center gap-2">
              <Badge variant="info">{{ accountNatureLabel(form.accountType) }}</Badge>
              <span class="text-theme-xs text-gray-400">{{ PLAN_CUENTAS_HELP.nature }}</span>
            </div>
          </div>
          <FormCheckbox
            v-model="form.isMovement"
            class="md:col-span-2"
            label="Cuenta de movimiento"
            :help="frozen ? PLAN_CUENTAS_HELP.codeFrozen : PLAN_CUENTAS_HELP.isMovement"
            :description="form.isMovement ? 'Recibe asientos; no tendrá subcuentas.' : 'Cuenta título: agrupa subcuentas y no recibe asientos.'"
            :disabled="frozen || !canWrite"
          />
          <FormCombobox
            v-if="isExpense"
            v-model="form.analyticalDestinationCode"
            class="md:col-span-2"
            label="Destino analítico (9x)"
            :help="PLAN_CUENTAS_HELP.analyticalDestination"
            :options="destinationSelectOptions"
            placeholder="Buscar cuenta 9x…"
            :disabled="!canWrite"
          />
          <FormInput
            v-model="form.sortOrder"
            type="number"
            label="Orden"
            :help="PLAN_CUENTAS_HELP.sortOrder"
            :disabled="!canWrite"
          />
          <FormCheckbox
            v-if="mode === 'edit'"
            v-model="form.isActive"
            label="Cuenta activa"
            :help="PLAN_CUENTAS_HELP.isActive"
            :disabled="!canWrite"
          />
        </div>
      </FormSectionCard>
    </div>

    <aside v-if="!isModal" class="space-y-6 xl:sticky xl:top-24">
      <FormSectionCard title="Resumen">
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between gap-2">
            <dt class="text-gray-500 dark:text-gray-400">Tipo</dt>
            <dd class="text-gray-800 dark:text-white/90">{{ CONTABILIDAD_ACCOUNT_TYPE_LABELS[form.accountType] ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-gray-500 dark:text-gray-400">Versión</dt>
            <dd class="text-gray-800 dark:text-white/90">{{ chartVersionLabel(account?.chartVersion ?? parent?.chartVersion) }}</dd>
          </div>
        </dl>
      </FormSectionCard>
      <div class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <BaseButton v-if="canWrite" type="submit" variant="primary" icon="lucide:save" block :loading="submitting">
          Guardar
        </BaseButton>
        <BaseButton variant="outline" type="button" block @click="emit('cancel')">Cancelar</BaseButton>
      </div>
    </aside>
  </form>
</template>
