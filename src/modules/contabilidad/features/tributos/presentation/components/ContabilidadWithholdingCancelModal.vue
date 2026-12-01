<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { validateCancelReason, type WithholdingRow } from '../../domain/taxes.rules'
import { WITHHOLDING_KIND_META } from '../labels'
import { fmtDate, fmtPen } from '../format'
import { useContabilidadCancelWithholding } from '../composables/useContabilidadTaxes'

/** Anulación con motivo (mín. 5 caracteres) y fecha opcional del asiento de reversión. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ row: WithholdingRow | null }>()

const reason = ref('')
const reversalDate = ref('')
const submitted = ref(false)
const cancel = useContabilidadCancelWithholding()
const meta = computed(() => (props.row ? WITHHOLDING_KIND_META[props.row.kind] : null))
const reasonError = computed(() => (submitted.value ? validateCancelReason(reason.value) : ''))

watch(open, (value) => {
  if (!value) return
  reason.value = ''
  reversalDate.value = ''
  submitted.value = false
})

async function onConfirm() {
  submitted.value = true
  if (!props.row || validateCancelReason(reason.value)) return
  try {
    await cancel.mutateAsync({
      kind: props.row.kind,
      id: props.row.id,
      body: { reason: reason.value.trim(), reversalDate: reversalDate.value || null },
    })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="`Anular ${meta?.singular ?? 'registro'}`" size="md">
    <div v-if="row" class="space-y-4">
      <p class="text-sm text-gray-600 dark:text-gray-300">
        {{ row.counterpartyName }} · {{ row.invoiceFullNumber ?? 'sin comprobante' }} · {{ fmtDate(row.date) }} ·
        <span class="font-mono font-semibold">{{ fmtPen(row.amount) }}</span>
      </p>
      <BaseAlert type="warning">
        Se revierte su asiento y se restituye el saldo del comprobante. La anulación queda registrada en la auditoría y no
        se puede deshacer.
      </BaseAlert>
      <FormTextarea
        v-model="reason"
        label="Motivo"
        required
        :rows="3"
        :error="reasonError"
        placeholder="Ej.: constancia registrada en el comprobante equivocado"
        help="Obligatorio, al menos 5 caracteres. Se guarda con el usuario y la fecha de la anulación."
      />
      <FormInput
        v-model="reversalDate"
        type="date"
        label="Fecha del asiento de reversión"
        help="Opcional. Por defecto se usa la fecha del documento si su periodo está abierto; si está cerrado, indique una fecha de un periodo abierto."
      />
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Volver</BaseButton>
        <BaseButton variant="danger" icon="lucide:ban" :loading="cancel.isPending.value" loading-text="Anulando..." @click="onConfirm">
          Anular
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
