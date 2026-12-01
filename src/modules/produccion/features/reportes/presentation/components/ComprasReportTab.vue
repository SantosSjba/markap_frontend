<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate } from '@shared/utils/formatters'
import ProduccionCurrencyStatsCard from '../../../../presentation/components/ProduccionCurrencyStatsCard.vue'
import ProduccionCurrencyAmounts from '../../../../presentation/components/ProduccionCurrencyAmounts.vue'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import type { CurrencyAmount, ProduccionPurchasesReport, ProduccionReportRange } from '../../domain/reportes.types'
import { useProduccionReport } from '../composables/useProduccionReportes'
import { reportFileName } from '../utils/produccion-report'
/**
 * Compras: lo recibido en el periodo por proveedor y moneda (y su equivalente en base) y las
 * órdenes de compra pendientes de recibir.
 */
const props = defineProps<{ range: ProduccionReportRange; periodLabel: string }>()
const router = useRouter()
const { format, baseCurrency } = useProduccionMoney()

const query = useProduccionReport('purchases', computed(() => props.range))
const data = computed<ProduccionPurchasesReport | undefined>(() => query.data.value)

type SupplierRow = ProduccionPurchasesReport['bySupplier'][number]
type PendingRow = ProduccionPurchasesReport['pending']['items'][number]
const supplierColumns = [
  { key: 'supplier', label: 'Proveedor', sortable: true, sortAccessor: (r: unknown) => (r as SupplierRow).supplierName },
  { key: 'orders', label: 'OC', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as SupplierRow).purchaseOrdersCount },
  { key: 'received', label: 'Recibido', help: 'Lo que llegó en el periodo, en la moneda de cada OC.', align: 'right' as const },
  { key: 'base', label: 'Equivalente', help: 'Lo recibido en moneda base: costo con que entró al almacén.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as SupplierRow).receivedBase },
]
const pendingColumns = [
  { key: 'code', label: 'Orden', sortable: true, sortAccessor: (r: unknown) => (r as PendingRow).code },
  { key: 'supplier', label: 'Proveedor' },
  { key: 'expected', label: 'Entrega esperada', sortable: true, sortAccessor: (r: unknown) => (r as PendingRow).expectedDay ?? '9999' },
  { key: 'pending', label: 'Por recibir', help: 'Valor de lo que falta llegar de esta OC.', align: 'right' as const },
]
function goSupplier(id: string) {
  void router.push({ name: 'produccion-compras-proveedor-detalle', params: { id } })
}
function goPurchaseOrder(id: string) {
  void router.push({ name: 'produccion-compras-orden-detalle', params: { id } })
}

const { isExporting, exportToExcel } = useExcelExport()
const joinAmounts = (list: CurrencyAmount[]) => list.map((a) => `${a.currency} ${a.amount.toFixed(2)}`).join(' · ')
async function exportExcel() {
  const d = data.value
  if (!d) return
  const base = baseCurrency.value
  await exportToExcel({
    fileName: reportFileName('compras', props.periodLabel),
    sheetName: 'Por proveedor',
    columns: [
      { header: 'Proveedor', key: 'supplier', width: 32 },
      { header: 'OC', key: 'orders', width: 7 },
      { header: 'Recibido (moneda de la OC)', key: 'received', width: 32 },
      { header: `Equivalente (${base})`, key: 'base', width: 18 },
    ],
    rows: d.bySupplier.map((s) => ({
      supplier: s.supplierName,
      orders: s.purchaseOrdersCount,
      received: joinAmounts(s.receivedByCurrency),
      base: s.receivedBase,
    })),
    additionalSheets: [
      {
        sheetName: 'Pendientes de recibir',
        columns: [
          { header: 'Orden', key: 'code', width: 14 },
          { header: 'Estado', key: 'status', width: 12 },
          { header: 'Proveedor', key: 'supplier', width: 30 },
          { header: 'Entrega esperada', key: 'expected', width: 16 },
          { header: 'Moneda', key: 'currency', width: 9 },
          { header: 'Por recibir', key: 'pending', width: 16 },
        ],
        rows: d.pending.items.map((p) => ({
          code: p.code,
          status: p.status,
          supplier: p.supplierName,
          expected: p.expectedDay ? formatShortDate(p.expectedDay) : '',
          currency: p.currency,
          pending: p.pendingAmount,
        })),
      },
    ],
  })
}
</script>

<template>
  <div class="space-y-5">
    <ReportSectionHeader
      title="Compras"
      :subtitle="`Recibido por proveedor y moneda · ${periodLabel}`"
      icon="lucide:truck"
      :exporting="isExporting"
      @export="exportExcel"
    >
    </ReportSectionHeader>

    <p v-if="query.isError.value" class="text-sm text-error-500">{{ getApiErrorMessage(query.error.value) }}</p>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <ProduccionCurrencyStatsCard title="Recibido" help="Lo que llegó en el periodo × precio de la OC, en la moneda de la OC (con IGV si la OC lo incluye)." :amounts="data?.received.byCurrency ?? []" subtitle="en la moneda de la OC" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:package-check" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
      <StatsCard compact title="Equivalente en base" help="Lo recibido pasado a moneda base: es el costo con que entró al almacén." :value="format(data?.received.base ?? 0)" :subtitle="`costo de ingreso (${baseCurrency})`" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Recepciones"
        :value="String(data?.received.receiptsCount ?? 0)"
        :subtitle="`${data?.received.purchaseOrdersCount ?? 0} órdenes de compra`"
        :loading="query.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:clipboard-list" :size="20" /></template>
      </StatsCard>
      <ProduccionCurrencyStatsCard
        title="Por recibir"
        help="Lo que falta llegar de las OC enviadas o recibidas en parte."
        :amounts="data?.pending.byCurrency ?? []"
        :subtitle="`${data?.pending.purchaseOrdersCount ?? 0} OC enviadas o parciales`"
        :loading="query.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
    </div>

    <div class="space-y-5">
      <div>
        <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Por proveedor</h3>
        <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <DataTable :columns="supplierColumns" :data="data?.bySupplier ?? []" row-key="supplierId" :loading="query.isFetching.value" empty-text="Sin recepciones en el periodo.">
            <template #row="{ row }">
              <td class="py-3 px-4 text-sm">
                <button type="button" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" @click="goSupplier((row as SupplierRow).supplierId)">
                  {{ (row as SupplierRow).supplierName }}
                </button>
              </td>
              <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as SupplierRow).purchaseOrdersCount }}</td>
              <td class="py-3 px-4 text-sm text-right font-semibold text-gray-800 dark:text-white/90"><ProduccionCurrencyAmounts :amounts="(row as SupplierRow).receivedByCurrency" /></td>
              <td class="py-3 px-4 text-sm text-right tabular-nums text-gray-500 dark:text-gray-400">{{ format((row as SupplierRow).receivedBase) }}</td>
            </template>
          </DataTable>
        </div>
      </div>
      <div>
        <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Pendientes de recibir</h3>
        <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <DataTable :columns="pendingColumns" :data="data?.pending.items ?? []" :loading="query.isFetching.value" empty-text="No hay órdenes de compra pendientes.">
            <template #row="{ row }">
              <td class="py-3 px-4 text-sm">
                <button type="button" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" @click="goPurchaseOrder((row as PendingRow).id)">
                  {{ (row as PendingRow).code }}
                </button>
                <span class="ml-2"><ProduccionStatusBadge kind="purchaseOrder" :status="(row as PendingRow).status" /></span>
              </td>
              <td class="py-3 px-4 text-sm text-gray-700 dark:text-gray-300">{{ (row as PendingRow).supplierName }}</td>
              <td class="py-3 px-4 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">
                {{ (row as PendingRow).expectedDay ? formatShortDate((row as PendingRow).expectedDay!) : '—' }}
              </td>
              <td class="py-3 px-4 text-sm text-right font-semibold tabular-nums">{{ format((row as PendingRow).pendingAmount, (row as PendingRow).currency) }}</td>
            </template>
          </DataTable>
        </div>
      </div>
    </div>
  </div>
</template>
