<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { toCalendarDateString } from '@shared/utils/formatters'
import { fmtDate, fmtPen } from '../../../tributos/presentation/format'
import { daysLeftToVoid } from '../../../facturacion-electronica/domain/cpe.rules'
import {
  useContabilidadCpeVoidCandidates,
  useContabilidadVoidInvoices,
} from '../../../facturacion-electronica/presentation/composables/useContabilidadCpe'

/** Comunicación de baja de facturas (dentro de 7 días; después corresponde nota de crédito). */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  periodId: string | undefined
  /** El proveedor anula también boletas (p. ej. Nubefact); si no, van en el resumen diario. */
  includeBoletas?: boolean
}>()

const selected = ref<string[]>([])
const reason = ref('')
const submitted = ref(false)
const today = toCalendarDateString()
const voidMutation = useContabilidadVoidInvoices()
const { data: candidates, isLoading } = useContabilidadCpeVoidCandidates(
  computed(() => props.periodId),
  computed(() => open.value),
  computed(() => Boolean(props.includeBoletas)),
)
const docLabel = computed(() => (props.includeBoletas ? 'comprobante' : 'factura'))

watch(open, (v) => {
  if (!v) return
  selected.value = []
  reason.value = ''
  submitted.value = false
})

const rows = computed(() =>
  (candidates.value ?? [])
    .filter((i) => i.electronicStatus !== 'VOIDED' && i.electronicStatus !== 'NONE')
    .map((i) => ({ ...i, daysLeft: daysLeftToVoid(i.issueDate, today) })),
)
function toggle(id: string, value: boolean) {
  selected.value = value ? [...new Set([...selected.value, id])] : selected.value.filter((x) => x !== id)
}
const errors = computed(() => ({
  selection: selected.value.length ? '' : `Seleccione al menos una ${docLabel.value}`,
  reason: reason.value.trim().length >= 5 ? '' : 'Indique el motivo (mínimo 5 caracteres)',
}))

async function onConfirm() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  try {
    await voidMutation.mutateAsync({ invoiceIds: selected.value, reason: reason.value.trim() })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="includeBoletas ? 'Comunicación de baja' : 'Comunicación de baja de facturas'" size="lg">
    <div class="space-y-4">
      <BaseAlert type="info">
        La baja se comunica hasta 7 días después de la emisión y solo si el comprobante no fue entregado al cliente.
        Pasado el plazo, emita una nota de crédito (motivo 01).
        <template v-if="includeBoletas"> Con el proveedor configurado también se anulan boletas.</template>
      </BaseAlert>
      <LoadingState v-if="isLoading" />
      <p v-else-if="!rows.length" class="py-4 text-center text-sm text-gray-500 dark:text-gray-400">
        No hay {{ includeBoletas ? 'comprobantes' : 'facturas' }} emitidos electrónicamente en el periodo activo.
      </p>
      <ul v-else class="max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
        <li v-for="row in rows" :key="row.id" class="flex items-center justify-between gap-3 px-3 py-2">
          <FormCheckbox
            :model-value="selected.includes(row.id)"
            :disabled="row.daysLeft < 0"
            :label="`${row.fullNumber} — ${row.customerName}`"
            :description="`${fmtDate(row.issueDate)} · ${fmtPen(row.totalAmount)}`"
            @update:model-value="toggle(row.id, $event)"
          />
          <Badge :variant="row.daysLeft < 0 ? 'error' : row.daysLeft <= 1 ? 'warning' : 'neutral'">
            {{ row.daysLeft < 0 ? 'Plazo vencido' : row.daysLeft === 0 ? 'Vence hoy' : `${row.daysLeft} días` }}
          </Badge>
        </li>
      </ul>
      <p v-if="submitted && errors.selection" class="text-xs text-error-500">{{ errors.selection }}</p>
      <FormTextarea
        v-model="reason"
        label="Motivo"
        required
        :rows="2"
        :error="submitted ? errors.reason : ''"
        help="Se informa a SUNAT en la comunicación de baja (p. ej. «Error en el RUC del cliente»)."
      />
    </div>
    <template #footer>
      <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="danger" icon="lucide:ban" :loading="voidMutation.isPending.value" loading-text="Comunicando..." @click="onConfirm">
          Comunicar baja
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
