<script setup lang="ts">
import { computed } from 'vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import { formatMoney } from '../../domain/currency'
import { formatDocDate } from '../../domain/document-rules'
import type { LinkedTaxDocumentDTO } from '../../domain/document.types'
/**
 * Detracciones, retenciones y percepciones vinculadas a un comprobante (incluye anuladas).
 * Con `canCancel` ofrece «Anular» (POST contabilidad-taxes/{tipo}/:id/cancel).
 */

const props = withDefaults(defineProps<{ rows: LinkedTaxDocumentDTO[]; loading?: boolean; canCancel?: boolean }>(), {
  loading: false,
  canCancel: false,
})
const emit = defineEmits<{ cancel: [row: LinkedTaxDocumentDTO] }>()

const KIND_LABELS: Record<string, string> = {
  DETRACCION: 'Detracción',
  RETENTION: 'Retención',
  PERCEPTION: 'Percepción',
}
const DIRECTION_LABELS: Record<string, string> = {
  PRACTICED: 'Practicada',
  SUFFERED: 'Sufrida',
}
const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  PAID: 'Depositada',
  ACTIVE: 'Vigente',
  CANCELLED: 'Anulada',
}

const columns = [
  { key: 'kind', label: 'Tributo' },
  { key: 'direction', label: 'Sentido', help: 'Practicada: la empresa es agente y la retiene/cobra. Sufrida: se la aplicó la otra parte y reduce el IGV por pagar.' },
  { key: 'date', label: 'Fecha' },
  { key: 'reference', label: 'Constancia / documento' },
  { key: 'ratePercent', label: 'Tasa', align: 'right' as const },
  { key: 'amount', label: 'Importe', align: 'right' as const },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: '', align: 'right' as const, card: 'actions' as const },
]
function rowActions(r: LinkedTaxDocumentDTO): ActionItem[] {
  if (!props.canCancel || r.status === 'CANCELLED') return []
  return [
    {
      label: 'Anular',
      icon: 'lucide:circle-x',
      danger: true,
      onClick: () => emit('cancel', r),
    },
  ]
}
const data = computed(() => props.rows)
const asRow = (r: unknown) => r as LinkedTaxDocumentDTO
</script>

<template>
  <BaseCard padding="none" class="block overflow-hidden">
    <DataTable
      :columns="columns"
      :data="data"
      :loading="loading"
      empty-text="Sin detracciones, retenciones ni percepciones vinculadas. Se registran en Tributos."
      row-key="id"
    >
      <template #row="{ row }">
        <td class="px-4 py-2.5 text-sm font-medium">{{ KIND_LABELS[asRow(row).kind] }}</td>
        <td class="px-4 py-2.5 text-sm">{{ DIRECTION_LABELS[asRow(row).direction] ?? '—' }}</td>
        <td class="whitespace-nowrap px-4 py-2.5 text-sm">{{ formatDocDate(asRow(row).date) }}</td>
        <td class="px-4 py-2.5 font-mono text-xs">{{ asRow(row).reference ?? '—' }}</td>
        <td class="whitespace-nowrap px-4 py-2.5 text-right text-sm tabular-nums">{{ Number(asRow(row).ratePercent) }}%</td>
        <td class="whitespace-nowrap px-4 py-2.5 text-right text-sm tabular-nums">{{ formatMoney(asRow(row).amount, 'PEN') }}</td>
        <td class="px-4 py-2.5">
          <Badge :variant="asRow(row).status === 'CANCELLED' ? 'error' : asRow(row).status === 'PENDING' ? 'warning' : 'success'">
            {{ STATUS_LABELS[asRow(row).status] ?? asRow(row).status }}
          </Badge>
          <span v-if="asRow(row).status === 'CANCELLED' && asRow(row).cancelReason" class="mt-1 block text-xs text-error-500">
            {{ asRow(row).cancelReason }}
          </span>
        </td>
        <td class="px-4 py-2.5 text-right">
          <ActionsDropdown v-if="rowActions(asRow(row)).length" :items="rowActions(asRow(row))" />
        </td>
      </template>
    </DataTable>
  </BaseCard>
</template>
