<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { fmtDate, fmtPen } from '../../../tributos/presentation/format'
import { isCpeNoteEmittable, requiresSingleReference } from '../../../facturacion-electronica/domain/cpe.rules'
import {
  useContabilidadCpeSalesNotes,
  useContabilidadEmitSalesNote,
} from '../../../facturacion-electronica/presentation/composables/useContabilidadCpe'

/** Emitir electrónicamente una nota de crédito (07) o de débito (08) ya registrada en Ventas. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ periodId: string | undefined }>()

const kind = ref<'CREDIT' | 'DEBIT'>('CREDIT')
const noteId = ref('')
const reasonCode = ref('')
const submitted = ref(false)
const emitNote = useContabilidadEmitSalesNote()
const { data: notes, isLoading } = useContabilidadCpeSalesNotes(
  kind,
  computed(() => props.periodId),
  computed(() => open.value),
)

watch(open, (v) => {
  if (!v) return
  noteId.value = ''
  reasonCode.value = ''
  submitted.value = false
})
watch(kind, () => {
  noteId.value = ''
  reasonCode.value = ''
})

const kindOptions = [
  { value: 'CREDIT', label: 'Nota de crédito', description: 'Anula, descuenta o devuelve (catálogo 09).', icon: 'lucide:minus-circle' },
  { value: 'DEBIT', label: 'Nota de débito', description: 'Intereses, penalidades o aumento de valor (catálogo 10).', icon: 'lucide:plus-circle' },
]
const creditReasons = [
  { value: '01', label: '01 — Anulación de la operación' },
  { value: '04', label: '04 — Descuento global' },
  { value: '06', label: '06 — Devolución total' },
  { value: '07', label: '07 — Devolución por ítem' },
  { value: '09', label: '09 — Disminución en el valor' },
  { value: '13', label: '13 — Ajuste de montos y/o fechas de pago' },
]
const debitReasons = [
  { value: '01', label: '01 — Intereses por mora' },
  { value: '02', label: '02 — Aumento en el valor' },
  { value: '03', label: '03 — Penalidades / otros conceptos' },
]
const reasonOptions = computed(() => [{ value: '', label: 'Según la nota registrada' }, ...(kind.value === 'CREDIT' ? creditReasons : debitReasons)])
// Solo notas vigentes que aún no se emitieron (o fueron rechazadas): estado que informa el backend.
const pendingNotes = computed(() => (notes.value ?? []).filter((n) => isCpeNoteEmittable(n)))
const emittedCount = computed(() => (notes.value ?? []).length - pendingNotes.value.length)
const noteOptions = computed(() =>
  pendingNotes.value
    .map((n) => ({
      value: n.id,
      label: `${n.fullNumber} — ${n.customerName}`,
      description: `${fmtDate(n.issueDate)} · ${fmtPen(n.totalAmount)} · modifica ${n.invoiceFullNumber ?? 'sin comprobante'}${n.electronicStatus === 'REJECTED' ? ' · rechazada antes' : ''}`,
    })),
)
const selected = computed(() => (notes.value ?? []).find((n) => n.id === noteId.value) ?? null)
const missingReference = computed(
  () => Boolean(selected.value) && !selected.value!.invoiceId && requiresSingleReference(selected.value!.issueDate),
)
const noteError = computed(() => (submitted.value && !noteId.value ? 'Seleccione la nota' : ''))

async function onConfirm() {
  submitted.value = true
  if (!noteId.value || missingReference.value) return
  try {
    await emitNote.mutateAsync({ kind: kind.value, noteId: noteId.value, reasonCode: reasonCode.value || null })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Emitir nota de crédito o débito" size="lg">
    <div class="space-y-4">
      <OptionCardGroup v-model="kind" :options="kindOptions" label="Tipo" />
      <FormCombobox
        v-model="noteId"
        :options="noteOptions"
        label="Nota registrada"
        required
        :loading="isLoading"
        :error="noteError"
        empty-text="No hay notas pendientes de emitir en el periodo activo"
        help="Notas vigentes creadas en Ventas › Comprobantes que aún no se enviaron. Se envían con el comprobante que modifican."
        :hint="emittedCount ? `${emittedCount} ya emitida${emittedCount === 1 ? '' : 's'} (no se muestra${emittedCount === 1 ? '' : 'n'}).` : undefined"
      />
      <FormSelect
        v-model="reasonCode"
        :options="reasonOptions"
        label="Motivo SUNAT"
        help="Código del catálogo 09 (crédito) o 10 (débito) que se informa en el XML."
      />
      <BaseAlert v-if="selected" type="info">
        Modifica a <span class="font-mono">{{ selected.invoiceFullNumber ?? '—' }}</span>. Plazo de envío: 3 días desde el día
        siguiente a la emisión ({{ fmtDate(selected.issueDate) }}).
      </BaseAlert>
      <BaseAlert v-if="missingReference" type="error" title="Falta el comprobante modificado">
        Desde el 01/01/2027 cada nota de crédito o débito debe modificar un solo comprobante. Vincule la nota a su factura
        o boleta en Ventas antes de emitirla.
      </BaseAlert>
      <p class="text-xs text-gray-500 dark:text-gray-400">
        Regla 2027 (RS 048-2026 / 143-2026): una nota por comprobante; no se aceptan notas que agrupen varias facturas.
      </p>
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" icon="lucide:send" :disabled="missingReference" :loading="emitNote.isPending.value" loading-text="Emitiendo..." @click="onConfirm">
          Emitir
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
