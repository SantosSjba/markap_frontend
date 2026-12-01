<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import ProduccionCurrencyStatsCard from '../../../../presentation/components/ProduccionCurrencyStatsCard.vue'
import ProduccionCurrencyAmounts from '../../../../presentation/components/ProduccionCurrencyAmounts.vue'
import type { CurrencyAmount, ProduccionCollectionsReport, ProduccionReportRange } from '../../domain/reportes.types'
import { useProduccionReport } from '../composables/useProduccionReportes'
import { reportFileName } from '../utils/produccion-report'
/**
 * Cobranzas: lo cobrado en el periodo (pagos − devoluciones) y, a hoy, el saldo por cobrar
 * por moneda, su antigüedad y los clientes con más deuda.
 */
const props = defineProps<{ range: ProduccionReportRange; periodLabel: string }>()
const router = useRouter()

const query = useProduccionReport('collections', computed(() => props.range))
const data = computed<ProduccionCollectionsReport | undefined>(() => query.data.value)

type AgingRow = ProduccionCollectionsReport['aging'][number]
type DebtorRow = ProduccionCollectionsReport['topDebtors'][number]
const agingTone: Record<AgingRow['key'], 'success' | 'info' | 'warning' | 'error'> = {
  '0-30': 'success',
  '31-60': 'info',
  '61-90': 'warning',
  '90+': 'error',
}
const agingColumns = [
  { key: 'label', label: 'Antigüedad' },
  { key: 'count', label: 'Pedidos', align: 'right' as const },
  { key: 'amount', label: 'Saldo', help: 'Lo que falta cobrar de los pedidos de ese grupo, con IGV.', align: 'right' as const },
]
const debtorColumns = [
  { key: 'client', label: 'Cliente', sortable: true, sortAccessor: (r: unknown) => (r as DebtorRow).clientName },
  { key: 'orders', label: 'Pedidos', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as DebtorRow).ordersCount },
  { key: 'oldest', label: 'Más antiguo', help: 'Días desde la fecha prometida de entrega (o la del pedido) de su saldo más antiguo.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as DebtorRow).oldestDays },
  { key: 'pending', label: 'Por cobrar', help: 'Saldo pendiente hoy de este cliente, con IGV.', align: 'right' as const },
]
function goClient(id: string) {
  void router.push({ name: 'produccion-clientes-detalle', params: { id } })
}

const { isExporting, exportToExcel } = useExcelExport()
const joinAmounts = (list: CurrencyAmount[]) => list.map((a) => `${a.currency} ${a.amount.toFixed(2)}`).join(' · ')
async function exportExcel() {
  const d = data.value
  if (!d) return
  const currencies = ['PEN', 'USD', 'EUR'] as const
  await exportToExcel({
    fileName: reportFileName('cobranzas', props.periodLabel),
    sheetName: 'Resumen por moneda',
    columns: [
      { header: 'Moneda', key: 'currency', width: 9 },
      { header: 'Recibido', key: 'received', width: 16 },
      { header: 'Devuelto', key: 'refunded', width: 16 },
      { header: 'Cobrado neto', key: 'net', width: 16 },
      { header: 'Por cobrar (hoy)', key: 'pending', width: 18 },
    ],
    rows: currencies
      .map((c) => ({
        currency: c,
        received: d.collected.receivedByCurrency.find((a) => a.currency === c)?.amount ?? 0,
        refunded: d.collected.refundedByCurrency.find((a) => a.currency === c)?.amount ?? 0,
        net: d.collected.byCurrency.find((a) => a.currency === c)?.amount ?? 0,
        pending: d.pending.byCurrency.find((a) => a.currency === c)?.amount ?? 0,
      }))
      .filter((r) => r.received || r.refunded || r.net || r.pending),
    additionalSheets: [
      {
        sheetName: 'Antigüedad',
        columns: [
          { header: 'Antigüedad', key: 'label', width: 16 },
          { header: 'Pedidos', key: 'count', width: 9 },
          { header: 'Saldo', key: 'amount', width: 32 },
        ],
        rows: d.aging.map((a) => ({ label: a.label, count: a.count, amount: joinAmounts(a.byCurrency) })),
      },
      {
        sheetName: 'Deudores',
        columns: [
          { header: 'Cliente', key: 'client', width: 32 },
          { header: 'Pedidos', key: 'orders', width: 9 },
          { header: 'Días (más antiguo)', key: 'oldest', width: 16 },
          { header: 'Por cobrar', key: 'pending', width: 32 },
        ],
        rows: d.topDebtors.map((t) => ({
          client: t.clientName,
          orders: t.ordersCount,
          oldest: t.oldestDays,
          pending: joinAmounts(t.pendingByCurrency),
        })),
      },
    ],
  })
}
</script>

<template>
  <div class="space-y-5">
    <ReportSectionHeader
      title="Cobranzas"
      :subtitle="`Cobrado en el periodo y saldo por cobrar a hoy · ${periodLabel}`"
      icon="lucide:wallet"
      :exporting="isExporting"
      @export="exportExcel"
    >
    </ReportSectionHeader>

    <p v-if="query.isError.value" class="text-sm text-error-500">{{ getApiErrorMessage(query.error.value) }}</p>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <ProduccionCurrencyStatsCard title="Cobrado" help="Pagos registrados en el periodo, menos devoluciones, en su moneda." :amounts="data?.collected.byCurrency ?? []" subtitle="neto de devoluciones" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
      <StatsCard compact title="Pagos registrados" :value="String(data?.collected.paymentsCount ?? 0)" subtitle="en el periodo" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
      </StatsCard>
      <ProduccionCurrencyStatsCard title="Por cobrar" help="Saldo pendiente hoy de los pedidos no cancelados (también los entregados), con IGV. No depende del periodo." :amounts="data?.pending.byCurrency ?? []" subtitle="a hoy" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
      <StatsCard compact title="Pedidos con saldo" help="Pedidos no cancelados a los que hoy les falta cobrar algo." :value="String(data?.pending.ordersCount ?? 0)" subtitle="no cancelados" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:shopping-bag" :size="20" /></template>
      </StatsCard>
    </div>

    <div class="space-y-5">
      <div>
        <h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Antigüedad del saldo
          <HelpTooltip text="Agrupa los saldos por los días que pasaron desde la fecha prometida de entrega (o la del pedido)." :size="13" width="w-64" align="start" />
        </h3>
        <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <DataTable :columns="agingColumns" :data="data?.aging ?? []" row-key="key" :loading="query.isFetching.value" empty-text="Sin saldos por cobrar.">
            <template #row="{ row }">
              <td class="py-3 px-4 text-sm"><Badge :variant="agingTone[(row as AgingRow).key]">{{ (row as AgingRow).label }}</Badge></td>
              <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as AgingRow).count }}</td>
              <td class="py-3 px-4 text-sm text-right font-semibold text-gray-800 dark:text-white/90"><ProduccionCurrencyAmounts :amounts="(row as AgingRow).byCurrency" /></td>
            </template>
          </DataTable>
        </div>
      </div>
      <div>
        <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Clientes con más saldo <span class="font-normal text-gray-400">(top 10)</span></h3>
        <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <DataTable :columns="debtorColumns" :data="data?.topDebtors ?? []" row-key="clientId" :loading="query.isFetching.value" empty-text="Ningún cliente tiene saldo pendiente.">
            <template #row="{ row }">
              <td class="py-3 px-4 text-sm">
                <button type="button" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" @click="goClient((row as DebtorRow).clientId)">
                  {{ (row as DebtorRow).clientName }}
                </button>
              </td>
              <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as DebtorRow).ordersCount }}</td>
              <td class="py-3 px-4 text-sm text-right tabular-nums text-gray-500 dark:text-gray-400">{{ (row as DebtorRow).oldestDays }} días</td>
              <td class="py-3 px-4 text-sm text-right font-semibold text-gray-800 dark:text-white/90"><ProduccionCurrencyAmounts :amounts="(row as DebtorRow).pendingByCurrency" /></td>
            </template>
          </DataTable>
        </div>
      </div>
    </div>
  </div>
</template>
