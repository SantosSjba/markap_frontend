<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import { formatMoney } from '../../domain/currency'
import { documentStatusVariant, formatDocDate, isCancelled } from '../../domain/document-rules'
/**
 * Tabla de notas o cobros/pagos de un comprobante (pestañas del detalle), con la
 * anulación por fila y el acceso al asiento.
 */

export interface DocumentMovementRow {
  id: string
  kind: 'CREDIT' | 'DEBIT' | 'SETTLEMENT'
  label: string
  number: string | null
  date: string
  detail: string | null
  amountPen: string
  foreign: string | null
  fxDifference?: string
  status: string
  cancelReason: string | null
  journalEntryId: string | null
}

const props = withDefaults(
  defineProps<{
    rows: DocumentMovementRow[]
    loading?: boolean
    numberLabel: string
    emptyText: string
    statusLabels: Record<string, string>
    canCancel?: boolean
    showFx?: boolean
  }>(),
  { loading: false, canCancel: false, showFx: false },
)
const emit = defineEmits<{ cancel: [row: DocumentMovementRow] }>()
const router = useRouter()

const columns = computed(() => [
  { key: 'label', label: 'Tipo' },
  { key: 'number', label: props.numberLabel },
  { key: 'date', label: 'Fecha' },
  { key: 'detail', label: 'Detalle' },
  { key: 'amountPen', label: 'Importe', align: 'right' as const, help: 'En soles aplicados al comprobante; debajo, el importe en moneda extranjera.' },
  ...(props.showFx
    ? [{ key: 'fx', label: 'Dif. cambio', align: 'right' as const, help: 'Ganancia (776) o pérdida (676) por la diferencia entre el TC del comprobante y el del día.' }]
    : []),
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: '', align: 'right' as const },
])
const data = computed(() => props.rows)
const asRow = (r: unknown) => r as DocumentMovementRow

function actions(r: DocumentMovementRow): ActionItem[] {
  const items: ActionItem[] = []
  if (r.journalEntryId) {
    items.push({
      label: 'Ver asiento',
      icon: 'lucide:book-open',
      onClick: () => void router.push({ name: 'contabilidad-asiento-detalle', params: { id: r.journalEntryId! } }),
    })
  }
  if (props.canCancel && !isCancelled(r.status)) {
    items.push({ label: 'Anular', icon: 'lucide:circle-x', danger: true, separator: items.length > 0, onClick: () => emit('cancel', r) })
  }
  return items
}
</script>

<template>
  <BaseCard padding="none" class="block overflow-hidden">
    <DataTable :columns="columns" :data="data" :loading="loading" :empty-text="emptyText" row-key="id">
      <template #row="{ row }">
        <td class="px-4 py-3 text-sm font-medium">{{ asRow(row).label }}</td>
        <td class="px-4 py-3 font-mono text-sm whitespace-nowrap">{{ asRow(row).number ?? '—' }}</td>
        <td class="whitespace-nowrap px-4 py-3 text-sm">{{ formatDocDate(asRow(row).date) }}</td>
        <td class="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
          {{ asRow(row).detail ?? '' }}
          <span v-if="isCancelled(asRow(row).status) && asRow(row).cancelReason" class="block text-xs text-error-500">Anulado: {{ asRow(row).cancelReason }}</span>
        </td>
        <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums" :class="isCancelled(asRow(row).status) ? 'text-gray-400 line-through' : ''">
          {{ formatMoney(asRow(row).amountPen, 'PEN') }}
          <span v-if="asRow(row).foreign" class="block text-xs text-gray-500">{{ asRow(row).foreign }}</span>
        </td>
        <td v-if="showFx" class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
          <span :class="Number(asRow(row).fxDifference) > 0 ? 'text-success-600' : Number(asRow(row).fxDifference) < 0 ? 'text-error-600' : 'text-gray-400'">
            {{ Number(asRow(row).fxDifference ?? 0) ? formatMoney(asRow(row).fxDifference, 'PEN') : '—' }}
          </span>
        </td>
        <td class="px-4 py-3">
          <Badge :variant="documentStatusVariant(asRow(row).status)">{{ statusLabels[asRow(row).status] ?? asRow(row).status }}</Badge>
        </td>
        <td class="px-4 py-3 text-right">
          <ActionsDropdown v-if="actions(asRow(row)).length" :items="actions(asRow(row))" />
        </td>
      </template>
    </DataTable>
  </BaseCard>
</template>
