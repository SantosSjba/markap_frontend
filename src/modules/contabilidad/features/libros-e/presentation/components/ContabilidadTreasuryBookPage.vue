<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatPeriodName, toAmount } from '../../../tributos/domain/taxes.rules'
import { matchesSearch } from '../../../tributos/domain/pagination'
import { fmtDate, fmtPen } from '../../../tributos/presentation/format'
import { useClientPagination } from '../../../tributos/presentation/composables/useClientPagination'
import { summarizeTreasury } from '../../domain/ple.rules'
import type { PleTreasuryMovementRow } from '../../domain/ple.types'
import { useContabilidadTreasuryRegister } from '../composables/useContabilidadPle'

/** Libro caja (efectivo) o libro bancos (cuentas corrientes): movimientos del periodo. */
const props = defineProps<{ sourceType: 'CASH' | 'BANK' }>()

const isCash = props.sourceType === 'CASH'
const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)
const { data, isLoading } = useContabilidadTreasuryRegister(periodId, props.sourceType)
// La otra pata de una transferencia puede estar en el otro libro (caja ↔ bancos).
const { data: otherData } = useContabilidadTreasuryRegister(periodId, isCash ? 'BANK' : 'CASH')
const rows = computed(() => data.value?.rows ?? [])
const labels = computed(() => data.value?.labels ?? {})
const search = ref('')
const filtered = computed(() =>
  rows.value.filter((r) =>
    matchesSearch(search.value, r.description, r.cashBoxName, r.bankName, r.offsetAccountCode, r.offsetAccountName),
  ),
)
const { pageRows, pagination, setPage, setPageSize } = useClientPagination(filtered)
const totals = computed(() => summarizeTreasury(rows.value))

const isIn = (r: PleTreasuryMovementRow) => r.movementType === 'IN' || r.movementType === 'TRANSFER_IN'
const typeLabel = (r: PleTreasuryMovementRow) =>
  labels.value.movementTypeLabels?.[r.movementType] ?? (isIn(r) ? 'Ingreso' : 'Egreso')
const originLabel = (r: PleTreasuryMovementRow) => (r.originType ? labels.value.originTypeLabels?.[r.originType] ?? '' : '')
const placeOf = (r: PleTreasuryMovementRow) =>
  r.sourceType === 'CASH' ? (r.cashBoxName ?? r.cashBoxCode ?? 'Caja') : (r.bankName ?? r.bankCode ?? 'Banco')
const where = (r: PleTreasuryMovementRow) => placeOf(r)
const transferPeers = computed(() => {
  const map = new Map<string, PleTreasuryMovementRow[]>()
  for (const r of [...rows.value, ...(otherData.value?.rows ?? [])]) {
    if (!r.transferGroupId) continue
    map.set(r.transferGroupId, [...(map.get(r.transferGroupId) ?? []), r])
  }
  return map
})
/** Contrapartida visible: la cuenta contable o, en transferencias, la caja / cuenta de la otra pata. */
function offsetOf(r: PleTreasuryMovementRow): { code: string; name: string } {
  if (r.offsetAccountCode) return { code: r.offsetAccountCode, name: r.offsetAccountName ?? '' }
  const isTransfer = r.movementType === 'TRANSFER_IN' || r.movementType === 'TRANSFER_OUT'
  if (isTransfer && r.transferGroupId) {
    const peer = transferPeers.value.get(r.transferGroupId)?.find((p) => p.id !== r.id)
    if (peer) {
      return {
        code: peer.sourceType === 'CASH' ? '101' : '104',
        name: `${r.movementType === 'TRANSFER_IN' ? 'Transferencia desde' : 'Transferencia a'} ${placeOf(peer)}`,
      }
    }
    return { code: '', name: 'Transferencia entre cuentas propias' }
  }
  return { code: '', name: '' }
}

const columns: DataTableColumn[] = [
  { key: 'date', label: 'Fecha', sortable: true, sortAccessor: (r) => (r as PleTreasuryMovementRow).movementDate },
  { key: 'where', label: isCash ? 'Caja' : 'Cuenta bancaria' },
  { key: 'description', label: 'Glosa', help: 'Descripción del movimiento y su origen (cobro, pago, transferencia, detracción…).' },
  { key: 'offset', label: 'Contrapartida', help: 'Cuenta contable del otro lado del asiento.' },
  { key: 'in', label: 'Ingreso', align: 'right', help: 'Entradas de dinero en soles.' },
  { key: 'out', label: 'Egreso', align: 'right', help: 'Salidas de dinero en soles.' },
]

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `${isCash ? 'libro_caja' : 'libro_bancos'}_${activePeriod.value?.year}${String(activePeriod.value?.month ?? '').padStart(2, '0')}`,
    sheetName: isCash ? 'Libro caja' : 'Libro bancos',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: isCash ? 'Caja' : 'Cuenta', key: 'where', width: 24 },
      { header: 'Tipo', key: 'type', width: 16 },
      { header: 'Origen', key: 'origin', width: 20 },
      { header: 'Glosa', key: 'description', width: 40 },
      { header: 'Contrapartida', key: 'offset', width: 30 },
      { header: 'Moneda', key: 'currency', width: 8 },
      { header: 'Importe ME', key: 'foreign', width: 12 },
      { header: 'Ingreso (S/)', key: 'in', width: 14 },
      { header: 'Egreso (S/)', key: 'out', width: 14 },
    ],
    rows: filtered.value.map((r) => ({
      date: fmtDate(r.movementDate),
      where: where(r),
      type: typeLabel(r),
      origin: originLabel(r),
      description: r.description,
      offset: `${offsetOf(r).code} ${offsetOf(r).name}`.trim(),
      currency: r.currencyCode,
      foreign: r.foreignAmount ? toAmount(r.foreignAmount) : '',
      in: isIn(r) ? Math.abs(toAmount(r.amount)) : '',
      out: isIn(r) ? '' : Math.abs(toAmount(r.amount)),
    })),
  })
}

const pageHelp = isCash
  ? [{ term: 'Libro caja', text: 'Movimientos de efectivo (cuenta 101). En el PLE corresponde al formato 1.1 «Caja y Bancos — movimientos del efectivo».' }]
  : [{ term: 'Libro bancos', text: 'Movimientos de las cuentas corrientes (cuenta 104). En el PLE corresponde al formato 1.2 «Caja y Bancos — movimientos de la cuenta corriente».' }]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader :title="isCash ? 'Libro caja' : 'Libro bancos'" :subtitle="`Ingresos y egresos · ${periodName}`" :help-items="pageHelp">
      <template #actions>
        <BaseButton variant="outline" class="flex w-full items-center justify-center gap-2 sm:w-auto" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
          <ExcelIcon class="h-5 w-5" />
          Exportar
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard compact title="Ingresos" :value="fmtPen(totals.inflow)" :loading="isLoading" help="Entradas del periodo en soles (sin anulados).">
        <template #icon><AppIcon icon="lucide:arrow-down-left" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Egresos" :value="fmtPen(totals.outflow)" :loading="isLoading" help="Salidas del periodo en soles (sin anulados).">
        <template #icon><AppIcon icon="lucide:arrow-up-right" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Variación neta" :value="fmtPen(totals.net)" :loading="isLoading" help="Ingresos − egresos del periodo. No es el saldo: el saldo incluye lo acumulado de meses anteriores.">
        <template #icon><AppIcon icon="lucide:scale" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Movimientos" :value="Number(totals.count).toLocaleString('es-PE')" :loading="isLoading" help="Movimientos vigentes del periodo.">
        <template #icon><AppIcon :icon="isCash ? 'lucide:wallet' : 'lucide:landmark'" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pageRows" :loading="isLoading" row-key="id" :empty-text="`Sin movimientos en ${periodName}.`">
        <template #toolbar>
          <div class="min-w-0 flex-1">
            <SearchInput v-model="search" placeholder="Buscar glosa o cuenta…" />
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm whitespace-nowrap">{{ fmtDate((row as PleTreasuryMovementRow).movementDate) }}</td>
          <td class="px-4 py-3 text-sm">{{ where(row as PleTreasuryMovementRow) }}</td>
          <td class="px-4 py-3 text-sm">
            <span class="block" :class="(row as PleTreasuryMovementRow).status === 'CANCELLED' ? 'line-through text-gray-400' : ''">
              {{ (row as PleTreasuryMovementRow).description }}
            </span>
            <span class="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-gray-400">
              <span>{{ typeLabel(row as PleTreasuryMovementRow) }}<template v-if="originLabel(row as PleTreasuryMovementRow)"> · {{ originLabel(row as PleTreasuryMovementRow) }}</template></span>
              <Badge v-if="(row as PleTreasuryMovementRow).status === 'CANCELLED'" variant="error">Anulado</Badge>
            </span>
          </td>
          <td class="px-4 py-3 text-sm">
            <span v-if="offsetOf(row as PleTreasuryMovementRow).code" class="font-mono">{{ offsetOf(row as PleTreasuryMovementRow).code }}</span>
            <span class="block text-xs text-gray-400">{{ offsetOf(row as PleTreasuryMovementRow).name || '—' }}</span>
          </td>
          <td class="px-4 py-3 text-right font-mono text-sm text-success-600 dark:text-success-500">
            {{ isIn(row as PleTreasuryMovementRow) ? fmtPen(Math.abs(toAmount((row as PleTreasuryMovementRow).amount))) : '' }}
          </td>
          <td class="px-4 py-3 text-right font-mono text-sm text-error-600 dark:text-error-500">
            {{ isIn(row as PleTreasuryMovementRow) ? '' : fmtPen(Math.abs(toAmount((row as PleTreasuryMovementRow).amount))) }}
          </td>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination v-bind="pagination" @update:current-page="setPage" @update:page-size="setPageSize" />
      </div>
    </BaseCard>
  </div>
</template>
