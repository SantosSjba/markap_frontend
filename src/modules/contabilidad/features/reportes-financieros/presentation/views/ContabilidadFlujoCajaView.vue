<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { useContabilidadCashFlowTreasury } from '../composables/useContabilidadReports'
import type { CashFlowTreasuryRowDTO } from '../../domain/reports.types'
import { formatPen, formatStatementAmount, periodLabel, reportFileName, toAmount } from '../../domain/report-format'
import { cashFlowTreasuryTotals, isInternalTransferRow } from '../../domain/cash-flow-treasury'

const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const { data, isLoading, isError, error } = useContabilidadCashFlowTreasury(periodId)

const label = computed(() => (data.value ? periodLabel(data.value.year, data.value.month) : ''))
/** Totales sin las transferencias internas (no son ingresos ni egresos de la empresa). */
const totals = computed(() => cashFlowTreasuryTotals(data.value?.rows ?? []))
const operatingRows = computed(() => (data.value?.rows ?? []).filter((r) => !isInternalTransferRow(r)))
const transferRows = computed(() => (data.value?.rows ?? []).filter((r) => isInternalTransferRow(r)))

const columns = [
  { key: 'label', label: 'Concepto' },
  { key: 'in', label: 'Ingresos', align: 'right' as const, help: 'Cobros y otros ingresos registrados en Tesorería.' },
  { key: 'out', label: 'Egresos', align: 'right' as const, help: 'Pagos y otras salidas registradas en Tesorería.' },
  { key: 'net', label: 'Neto', align: 'right' as const, help: 'Ingresos − egresos.' },
]

const { isExporting, exportToExcel } = useExcelExport()
async function exportExcel() {
  const d = data.value
  if (!d) return
  await exportToExcel({
    fileName: reportFileName('flujo-de-caja', label.value),
    sheetName: 'Flujo de caja',
    columns: [
      { header: 'Concepto', key: 'label', width: 32 },
      { header: 'Ingresos (S/)', key: 'in', width: 16 },
      { header: 'Egresos (S/)', key: 'out', width: 16 },
      { header: 'Neto (S/)', key: 'net', width: 16 },
    ],
    rows: [
      ...operatingRows.value.map((r) => ({ label: r.label, in: toAmount(r.inAmount) ?? 0, out: toAmount(r.outAmount) ?? 0, net: toAmount(r.netAmount) ?? 0 })),
      { label: 'Total (sin transferencias internas)', in: totals.value.totalIn, out: totals.value.totalOut, net: totals.value.net },
      ...transferRows.value.map((r) => ({ label: `Transferencia interna · ${r.label}`, in: toAmount(r.inAmount) ?? 0, out: toAmount(r.outAmount) ?? 0, net: toAmount(r.netAmount) ?? 0 })),
    ],
  })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:banknote"
      title="Flujo de caja"
      :subtitle="label || 'Cobros y pagos de Tesorería del periodo'"
      help="Resume los movimientos registrados en Tesorería (caja y bancos) del periodo activo. Para el estado de flujo de efectivo con las actividades de operación, inversión y financiamiento, use «Flujo de efectivo»."
    />

    <BaseAlert v-if="!activePeriod" type="warning">Elija un periodo en la barra de contexto contable.</BaseAlert>
    <BaseAlert v-if="isError" type="error" title="No se pudo cargar el flujo de caja">{{ getApiErrorMessage(error) }}</BaseAlert>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Ingresos" help="Total de cobros y entradas de dinero del periodo. No incluye las transferencias entre cajas y bancos propios." :value="formatPen(data ? totals.totalIn : null)" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:arrow-down-left" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Egresos" help="Total de pagos y salidas de dinero del periodo. No incluye las transferencias entre cajas y bancos propios." :value="formatPen(data ? totals.totalOut : null)" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:arrow-up-right" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Variación neta" help="Ingresos − egresos del periodo. Debajo, el importe movido entre cajas y bancos propios (no cambia el total disponible)." :value="formatPen(data ? totals.net : null)" :subtitle="totals.transfersOut || totals.transfersIn ? `transf. ${formatPen(Math.max(totals.transfersIn, totals.transfersOut))}` : undefined" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:activity" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Caja / bancos"
        help="Neto del periodo separado entre caja (efectivo) y cuentas bancarias."
        :value="formatPen((toAmount(data?.cashIn) ?? 0) - (toAmount(data?.cashOut) ?? 0))"
        :subtitle="`bancos ${formatPen((toAmount(data?.bankIn) ?? 0) - (toAmount(data?.bankOut) ?? 0))}`"
        :loading="isLoading"
      >
        <template #icon><AppIcon icon="lucide:landmark" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard class="block">
      <ReportSectionHeader
        title="Por tipo de movimiento"
        :subtitle="label"
        icon="lucide:list"
        :exporting="isExporting"
        @export="exportExcel"
      />
      <DataTable :columns="columns" :data="operatingRows" :loading="isLoading" row-key="movementType" empty-text="Sin movimientos de Tesorería en el periodo.">
        <template #row="{ row }">
          <td class="px-4 py-2.5 text-sm">{{ (row as CashFlowTreasuryRowDTO).label }}</td>
          <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount((row as CashFlowTreasuryRowDTO).inAmount) }}</td>
          <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount((row as CashFlowTreasuryRowDTO).outAmount) }}</td>
          <td class="px-4 py-2.5 text-right text-sm font-medium tabular-nums">{{ formatStatementAmount((row as CashFlowTreasuryRowDTO).netAmount) }}</td>
        </template>
        <template v-if="data && data.rows.length" #footer>
          <tr class="bg-gray-50 font-semibold dark:bg-gray-900">
            <td class="px-4 py-3 text-sm">Total</td>
            <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatStatementAmount(totals.totalIn) }}</td>
            <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatStatementAmount(totals.totalOut) }}</td>
            <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatStatementAmount(totals.net) }}</td>
          </tr>
          <tr v-for="t in transferRows" :key="t.movementType" class="text-gray-500 dark:text-gray-400">
            <td class="px-4 py-2.5 text-sm">Transferencia interna · {{ t.label }}</td>
            <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount(t.inAmount) }}</td>
            <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount(t.outAmount) }}</td>
            <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount(t.netAmount) }}</td>
          </tr>
        </template>
      </DataTable>
    </BaseCard>
  </div>
</template>
