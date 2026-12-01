<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadReopenPeriod } from '../composables/useContabilidadClosing'
import {
  CONTABILIDAD_REOPEN_REASON_MIN_LENGTH,
  validateReopenReason,
  type ReopenPeriodResultDTO,
} from '../../domain/closing.types'
import { CIERRE_HELP } from '../labels'

/** Reabrir un periodo cerrado: pide el motivo (≥ 10 caracteres) y muestra el mensaje del backend. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ period: { id: string; label: string; month: number } | null }>()
const emit = defineEmits<{ reopened: [result: ReopenPeriodResultDTO] }>()

const reopen = useContabilidadReopenPeriod()
const reason = ref('')
const touched = ref(false)
const serverError = ref<string | null>(null)
const reasonError = computed(() => (touched.value ? validateReopenReason(reason.value) : null))
const remaining = computed(() => Math.max(0, CONTABILIDAD_REOPEN_REASON_MIN_LENGTH - reason.value.trim().length))

watch(open, (value) => {
  if (!value) return
  reason.value = ''
  touched.value = false
  serverError.value = null
})

async function confirm() {
  touched.value = true
  if (!props.period || validateReopenReason(reason.value)) return
  serverError.value = null
  try {
    const result = await reopen.mutateAsync({ periodId: props.period.id, reason: reason.value.trim() })
    emit('reopened', result)
    open.value = false
  } catch (error) {
    serverError.value = getApiErrorMessage(error)
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="period ? `Reabrir ${period.label}` : 'Reabrir periodo'" size="md">
    <div class="space-y-4">
      <p class="text-sm text-gray-600 dark:text-gray-300">
        El periodo volverá a aceptar asientos. Solo se puede reabrir el último periodo cerrado.
      </p>
      <BaseAlert v-if="period?.month === 12" type="warning" title="Reapertura de diciembre">
        Se revertirán los asientos de cierre del ejercicio y de apertura del año siguiente. Al volver a cerrar se generan de nuevo.
      </BaseAlert>
      <FormTextarea
        v-model="reason"
        label="Motivo de la reapertura"
        :help="CIERRE_HELP.reopenReason"
        placeholder="Ej. Falta registrar la factura de compra F001-123 de octubre"
        :rows="3"
        :error="reasonError ?? undefined"
        :hint="!reasonError && remaining > 0 ? `Faltan ${remaining} caracteres` : undefined"
        required
        @blur="touched = true"
      />
      <BaseAlert v-if="serverError" type="error" title="No se pudo reabrir">{{ serverError }}</BaseAlert>
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" icon="lucide:lock-open" :loading="reopen.isPending.value" @click="confirm">
          Reabrir periodo
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
