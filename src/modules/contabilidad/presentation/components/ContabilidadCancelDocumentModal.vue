<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { CANCEL_REASON_MIN_LENGTH, cancelReasonViolation } from '../../domain/document-rules'
import type { CancelDocumentBody } from '../../domain/document.types'
/**
 * Anulación de un documento contable (comprobante, nota, cobro, pago, movimiento o
 * transferencia): motivo obligatorio (≥ 5 caracteres) y fecha opcional del asiento de
 * reversión. Emite `confirm` con el cuerpo listo para `POST …/cancel`.
 */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{
    title: string
    /** Documento que se anula: «F001-00000012 · Cliente SAC». */
    documentLabel: string
    /** Consecuencias de anular (p. ej. «se revierte el asiento y se restituye el saldo»). */
    consequence?: string
    loading?: boolean
    confirmText?: string
  }>(),
  { consequence: undefined, loading: false, confirmText: 'Anular' },
)
const emit = defineEmits<{ confirm: [body: CancelDocumentBody] }>()

const reason = ref('')
const reversalDate = ref('')
const submitted = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  reason.value = ''
  reversalDate.value = ''
  submitted.value = false
})

const reasonError = computed(() => (submitted.value ? (cancelReasonViolation(reason.value) ?? '') : ''))

function submit() {
  submitted.value = true
  if (cancelReasonViolation(reason.value)) return
  emit('confirm', { reason: reason.value.trim(), reversalDate: reversalDate.value || null })
}
</script>

<template>
  <BaseModal v-model="open" :title="title" size="md" :persistent="loading">
    <form id="contabilidad-cancel-document" class="space-y-4" novalidate @submit.prevent="submit">
      <BaseAlert type="warning" :title="documentLabel">
        {{ consequence ?? 'Se revierte su asiento contable y el documento queda como «Anulado». No se puede deshacer.' }}
      </BaseAlert>
      <FormTextarea
        v-model="reason"
        label="Motivo de la anulación"
        :help="`Queda registrado junto al documento y en la auditoría. Mínimo ${CANCEL_REASON_MIN_LENGTH} caracteres.`"
        :rows="3"
        required
        placeholder="Ej.: comprobante emitido con importe errado"
        :error="reasonError"
      />
      <FormInput
        v-model="reversalDate"
        type="date"
        label="Fecha de la reversión (opcional)"
        help="Fecha del asiento que revierte al original. Si la deja vacía se usa la fecha del documento cuando su periodo sigue abierto; si está cerrado, indique una fecha de un periodo abierto."
      />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="loading" @click="open = false">Volver</BaseButton>
        <BaseButton
          variant="danger"
          type="submit"
          form="contabilidad-cancel-document"
          icon="lucide:circle-x"
          :loading="loading"
          loading-text="Anulando..."
        >
          {{ confirmText }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
