<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate } from '@shared/utils/formatters'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import type {
  ProduccionProfitabilityFurniture,
  ProduccionProfitabilityOrder,
  ProduccionProfitabilityReport,
  ProduccionReportRange,
} from '../../domain/reportes.types'
import { useProduccionReport } from '../composables/useProduccionReportes'
import { pct, reportFileName } from '../utils/produccion-report'
/**
 * Rentabilidad en moneda base: por pedido terminado (listo o entregado en el periodo) y por
 * mueble, comparando el costo estimado con el real (OT + stock + entregas).
 */
const props = defineProps<{ range: ProduccionReportRange; periodLabel: string }>()
const router = useRouter()
const { format, baseCurrency } = useProduccionMoney()

const query = useProduccionReport('profitability', computed(() => props.range))
const data = computed<ProduccionProfitabilityReport | undefined>(() => query.data.value)
const totals = computed(() => data.value?.totals)
const money = (n: number | null | undefined) => (n == null ? '—' : format(n))

const view = ref<'pedidos' | 'muebles'>('pedidos')
const viewTabs = [
  { id: 'pedidos' as const, label: 'Por pedido', icon: 'lucide:package' },
  { id: 'muebles' as const, label: 'Por mueble', icon: 'lucide:armchair' },
]

const marginClass = (m: number | null | undefined) =>
  m == null
    ? 'text-gray-400'
    : m < 0
      ? 'text-error-600 dark:text-error-500'
      : m < 15
        ? 'text-warning-600 dark:text-orange-400'
        : 'text-success-600 dark:text-success-500'

type OrderRow = ProduccionProfitabilityOrder
type FurnitureRow = ProduccionProfitabilityFurniture
const orderColumns = [
  { key: 'code', label: 'Pedido', sortable: true, sortAccessor: (r: unknown) => (r as OrderRow).code },
  { key: 'completedDay', label: 'Terminado', help: 'Día en que el pedido quedó listo o se entregó.', sortable: true, sortAccessor: (r: unknown) => (r as OrderRow).completedDay ?? '' },
  { key: 'revenue', label: 'Ingreso', help: 'Subtotal sin IGV, pasado a moneda base con su tipo de cambio.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as OrderRow).revenueBase ?? 0 },
  { key: 'estimated', label: 'Costo estimado', help: 'El costo que se calculó al cotizar cada mueble.', align: 'right' as const },
  { key: 'real', label: 'Costo real', help: 'Materiales, mano de obra y gastos reales, piezas de stock y costos de entrega.', align: 'right' as const },
  { key: 'profit', label: 'Utilidad real', help: 'Ingreso − costo real.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as OrderRow).realProfit ?? 0 },
  { key: 'margin', label: 'Margen', help: 'Utilidad real sobre el ingreso, en porcentaje.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as OrderRow).marginPercent ?? -999 },
]
/** Clave estable por fila: el id del mueble; sin id (a medida), nombre + posición */
const furnitureRows = computed(() =>
  (data.value?.byFurniture ?? []).map((f, i) => ({ ...f, rowKey: f.furnitureId ?? `${f.name}-${i}` })),
)
const furnitureColumns = [
  { key: 'name', label: 'Mueble', sortable: true, sortAccessor: (r: unknown) => (r as FurnitureRow).name },
  { key: 'quantity', label: 'Unidades', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as FurnitureRow).quantity },
  { key: 'revenue', label: 'Ingreso', help: 'Parte del subtotal sin IGV que corresponde a este mueble, en moneda base.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as FurnitureRow).revenueBase },
  { key: 'estimated', label: 'Costo estimado', help: 'El costo que se calculó al cotizar cada mueble.', align: 'right' as const },
  { key: 'real', label: 'Costo real', help: 'Materiales, mano de obra y gastos reales, piezas de stock y costos de entrega.', align: 'right' as const },
  { key: 'profit', label: 'Utilidad real', help: 'Ingreso − costo real.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as FurnitureRow).realProfit },
  { key: 'margin', label: 'Margen', help: 'Utilidad real sobre el ingreso, en porcentaje.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as FurnitureRow).marginPercent ?? -999 },
]
function goOrder(id: string) {
  void router.push({ name: 'produccion-ventas-pedido-detalle', params: { id } })
}

const { isExporting, exportToExcel } = useExcelExport()
async function exportExcel() {
  const d = data.value
  if (!d) return
  const base = baseCurrency.value
  await exportToExcel({
    fileName: reportFileName('rentabilidad', props.periodLabel),
    sheetName: 'Por pedido',
    columns: [
      { header: 'Pedido', key: 'code', width: 14 },
      { header: 'Cliente', key: 'client', width: 28 },
      { header: 'Terminado', key: 'day', width: 12 },
      { header: 'Moneda', key: 'currency', width: 9 },
      { header: 'Subtotal (sin IGV)', key: 'subtotal', width: 16 },
      { header: 'Tipo de cambio', key: 'rate', width: 13 },
      { header: `Ingreso (${base})`, key: 'revenue', width: 16 },
      { header: `Costo estimado (${base})`, key: 'estimated', width: 18 },
      { header: `Costo OT (${base})`, key: 'wo', width: 15 },
      { header: `Costo de stock (${base})`, key: 'stock', width: 17 },
      { header: `Costo de entrega (${base})`, key: 'delivery', width: 18 },
      { header: `Costo real (${base})`, key: 'real', width: 16 },
      { header: `Utilidad real (${base})`, key: 'profit', width: 17 },
      { header: 'Margen (%)', key: 'margin', width: 11 },
      { header: 'Observaciones', key: 'notes', width: 36 },
    ],
    rows: d.orders.map((o) => ({
      code: o.code,
      client: o.clientName,
      day: o.completedDay ? formatShortDate(o.completedDay) : '',
      currency: o.currency,
      subtotal: o.subtotal,
      rate: o.exchangeRate ?? '',
      revenue: o.revenueBase ?? '',
      estimated: o.estimatedCost ?? '',
      wo: o.workOrdersCost ?? '',
      stock: o.fromStockCost ?? '',
      delivery: o.deliveryCostBase ?? '',
      real: o.realCost ?? '',
      profit: o.realProfit ?? '',
      margin: o.marginPercent ?? '',
      notes: [
        o.estimateBackfilled && 'Estimado retroactivo',
        o.estimateMissing && 'Sin costo estimado',
        o.costMissing && 'Costo faltante',
        o.missingRate && 'Sin tipo de cambio',
      ]
        .filter(Boolean)
        .join(' · '),
    })),
    additionalSheets: [
      {
        sheetName: 'Por mueble',
        columns: [
          { header: 'Código', key: 'code', width: 14 },
          { header: 'Mueble', key: 'name', width: 30 },
          { header: 'Categoría', key: 'category', width: 18 },
          { header: 'Unidades', key: 'quantity', width: 10 },
          { header: 'Pedidos', key: 'orders', width: 9 },
          { header: `Ingreso (${base})`, key: 'revenue', width: 16 },
          { header: `Costo estimado (${base})`, key: 'estimated', width: 18 },
          { header: `Costo real (${base})`, key: 'real', width: 16 },
          { header: `Utilidad real (${base})`, key: 'profit', width: 17 },
          { header: 'Margen (%)', key: 'margin', width: 11 },
        ],
        rows: d.byFurniture.map((f) => ({
          code: f.code ?? '',
          name: f.name,
          category: f.category ?? '',
          quantity: f.quantity,
          orders: f.ordersCount,
          revenue: f.revenueBase,
          estimated: f.estimatedCost,
          real: f.realCost,
          profit: f.realProfit,
          margin: f.marginPercent ?? '',
        })),
      },
    ],
  })
}
</script>

<template>
  <div class="space-y-5">
    <ReportSectionHeader
      title="Rentabilidad"
      :subtitle="`Estimado frente a real, en ${baseCurrency} · ${periodLabel}`"
      icon="lucide:percent"
      :exporting="isExporting"
      @export="exportExcel"
    >
      <template #actions>
        <HelpTooltip
          title="¿Cómo se calcula?"
          :items="[
            { term: 'Qué pedidos entran', text: 'Pedidos que quedaron listos o se entregaron en el periodo.' },
            { term: 'Avisos', text: '«Estimado retroactivo»: el estimado se reconstruyó al migrar. «Costo faltante»: una pieza de stock no tiene costo y el costo real queda incompleto.' },
          ]"
          label="Cómo leer este reporte"
          width="w-80"
          align="end"
        />
        <BaseTabs v-model="view" :tabs="viewTabs" variant="segmented" />
      </template>
    </ReportSectionHeader>

    <p v-if="query.isError.value" class="text-sm text-error-500">{{ getApiErrorMessage(query.error.value) }}</p>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Ingresos" help="Subtotal sin IGV de los pedidos listos o entregados en el periodo, pasado a moneda base." :value="money(totals?.revenueBase ?? 0)" :subtitle="`${totals?.ordersCount ?? 0} pedidos · sin IGV`" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Costo real" help="Lo que costó de verdad: materiales, mano de obra y gastos de sus OT, piezas de stock y costos de entrega." :value="money(totals?.realCost ?? 0)" :subtitle="`estimado ${money(totals?.estimatedCost ?? 0)}`" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:hammer" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Utilidad real" help="Ingresos − costo real. El margen es la utilidad sobre los ingresos." :value="money(totals?.realProfit ?? 0)" :subtitle="`margen ${pct(totals?.marginPercent)}`" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:piggy-bank" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Utilidad estimada" help="Ingresos − costo estimado al cotizar cada mueble. Compárela con la utilidad real." :value="money(totals?.estimatedProfit ?? 0)" :subtitle="`margen ${pct(totals?.estimatedMarginPercent)}`" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:calculator" :size="20" /></template>
      </StatsCard>
    </div>

    <div v-if="totals && (totals.excludedMissingRate || totals.ordersWithMissingCost)" class="flex flex-wrap gap-2 text-sm">
      <Badge v-if="totals.excludedMissingRate" variant="warning">
        {{ totals.excludedMissingRate }} {{ totals.excludedMissingRate === 1 ? 'pedido excluido' : 'pedidos excluidos' }} por falta de tipo de cambio
      </Badge>
      <Badge v-if="totals.ordersWithMissingCost" variant="warning">
        {{ totals.ordersWithMissingCost }} con costo faltante (costo real incompleto)
      </Badge>
    </div>

    <div v-if="view === 'pedidos'" class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <DataTable :columns="orderColumns" :data="data?.orders ?? []" row-key="orderId" :loading="query.isFetching.value" empty-text="No hay pedidos listos o entregados en el periodo.">
        <template #row="{ row }">
          <td class="py-3 px-4 text-sm">
            <button type="button" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" @click="goOrder((row as OrderRow).orderId)">
              {{ (row as OrderRow).code }}
            </button>
            <span class="ml-2"><ProduccionStatusBadge kind="order" :status="(row as OrderRow).status" /></span>
            <span class="block text-xs text-gray-500 dark:text-gray-400">{{ (row as OrderRow).clientName }}</span>
            <span class="mt-1 flex flex-wrap gap-1">
              <Badge v-if="(row as OrderRow).estimateBackfilled" variant="info">Estimado retroactivo</Badge>
              <Badge v-if="(row as OrderRow).estimateMissing" variant="neutral">Sin estimado</Badge>
              <Badge v-if="(row as OrderRow).costMissing" variant="warning">Costo faltante</Badge>
              <Badge v-if="(row as OrderRow).missingRate" variant="error">Sin tipo de cambio</Badge>
            </span>
          </td>
          <td class="py-3 px-4 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">
            {{ (row as OrderRow).completedDay ? formatShortDate((row as OrderRow).completedDay!) : '—' }}
          </td>
          <td class="py-3 px-4 text-sm text-right tabular-nums">
            <div>
              {{ money((row as OrderRow).revenueBase) }}
              <span v-if="(row as OrderRow).currency !== baseCurrency" class="block text-xs text-gray-400">
                {{ format((row as OrderRow).subtotal, (row as OrderRow).currency) }} × {{ (row as OrderRow).exchangeRate ?? '—' }}
              </span>
            </div>
          </td>
          <td class="py-3 px-4 text-sm text-right tabular-nums text-gray-500 dark:text-gray-400">{{ money((row as OrderRow).estimatedCost) }}</td>
          <td class="py-3 px-4 text-sm text-right tabular-nums">
            <div>
              {{ money((row as OrderRow).realCost) }}
              <span v-if="(row as OrderRow).realCost != null" class="block text-xs text-gray-400">
                OT {{ money((row as OrderRow).workOrdersCost) }} · stock {{ money((row as OrderRow).fromStockCost) }}
              </span>
            </div>
          </td>
          <td class="py-3 px-4 text-sm text-right font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ money((row as OrderRow).realProfit) }}</td>
          <td class="py-3 px-4 text-sm text-right tabular-nums" :class="marginClass((row as OrderRow).marginPercent)">
            <div>
              {{ pct((row as OrderRow).marginPercent) }}
              <span class="block text-xs text-gray-400">est. {{ pct((row as OrderRow).estimatedMarginPercent) }}</span>
            </div>
          </td>
        </template>
      </DataTable>
    </div>

    <div v-else class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <DataTable :columns="furnitureColumns" :data="furnitureRows" row-key="rowKey" :loading="query.isFetching.value" empty-text="Sin muebles en los pedidos del periodo.">
        <template #row="{ row }">
          <td class="py-3 px-4 text-sm">
            <span class="block font-medium text-gray-800 dark:text-white/90">{{ (row as FurnitureRow).name }}</span>
            <span class="text-xs text-gray-500 dark:text-gray-400">
              {{ (row as FurnitureRow).code ?? 'A medida' }}<template v-if="(row as FurnitureRow).category"> · {{ (row as FurnitureRow).category }}</template>
              · {{ (row as FurnitureRow).ordersCount }} {{ (row as FurnitureRow).ordersCount === 1 ? 'pedido' : 'pedidos' }}
            </span>
          </td>
          <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as FurnitureRow).quantity }}</td>
          <td class="py-3 px-4 text-sm text-right tabular-nums">{{ money((row as FurnitureRow).revenueBase) }}</td>
          <td class="py-3 px-4 text-sm text-right tabular-nums text-gray-500 dark:text-gray-400">{{ money((row as FurnitureRow).estimatedCost) }}</td>
          <td class="py-3 px-4 text-sm text-right tabular-nums">{{ money((row as FurnitureRow).realCost) }}</td>
          <td class="py-3 px-4 text-sm text-right font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ money((row as FurnitureRow).realProfit) }}</td>
          <td class="py-3 px-4 text-sm text-right tabular-nums" :class="marginClass((row as FurnitureRow).marginPercent)">{{ pct((row as FurnitureRow).marginPercent) }}</td>
        </template>
      </DataTable>
    </div>
  </div>
</template>
