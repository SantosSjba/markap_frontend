<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import MonthlyBarChart from '@shared/presentation/components/reports/MonthlyBarChart.vue'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import PeriodBreakdownTable, { type PeriodColumn } from '@shared/presentation/components/reports/PeriodBreakdownTable.vue'
import {
  barItems,
  periodKeys,
  periodName,
  type ReportPeriodParams,
} from '@shared/presentation/components/reports/report-period'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import type { CurrencyCode } from '@shared/utils/money'
import ProduccionCurrencyAmounts from '../../../../presentation/components/ProduccionCurrencyAmounts.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import type { CurrencyAmount, ProduccionReportRange, ProduccionSalesReport } from '../../domain/reportes.types'
import { useProduccionReport } from '../composables/useProduccionReportes'
import { amountIn, currenciesIn, pct, reportFileName, valueByPeriod } from '../utils/produccion-report'
/**
 * Ventas: cotizado frente a aceptado por mes (o año), por cliente y por categoría.
 * Montos netos (subtotal tras descuentos, sin IGV), cada moneda por separado.
 */
const props = defineProps<{ range: ProduccionReportRange; params: ReportPeriodParams; periodLabel: string }>()
const { format, baseCurrency } = useProduccionMoney()

const query = useProduccionReport('sales', computed(() => props.range))
const data = computed<ProduccionSalesReport | undefined>(() => query.data.value)

// Moneda de las tarjetas y del gráfico (soles y dólares nunca comparten cifra ni escala)
const currencies = computed(() =>
  currenciesIn(data.value?.quoted.byCurrency, data.value?.accepted.byCurrency),
)
const currency = ref<string>(baseCurrency.value)
// Empieza en la moneda base; si no hay montos en ella, la primera con datos.
watch(baseCurrency, (base, prev) => {
  if (currency.value === prev) currency.value = base
})
watch(
  [currencies, baseCurrency],
  ([list, base]) => {
    if (list.length && !list.includes(currency.value))
      currency.value = list.includes(base) ? base : list[0]!
  },
  { immediate: true },
)
const currencyTabs = computed(() => currencies.value.map((c) => ({ id: c, label: c })))
const money = (n: number, c: string = currency.value) => format(n, c as CurrencyCode)

// ── Gráfico ──
type Series = 'accepted' | 'quoted'
const series = ref<Series>('accepted')
const seriesTabs = [
  { id: 'accepted' as const, label: 'Aceptado', icon: 'lucide:circle-check' },
  { id: 'quoted' as const, label: 'Cotizado', icon: 'lucide:file-text' },
]
const unit = computed(() => (props.params.granularity === 'year' ? 'año' : 'mes'))
const keys = computed(() => periodKeys(props.params, (data.value?.monthly ?? []).map((m) => m.month)))
const chartItems = computed(() =>
  barItems(
    keys.value,
    (k) =>
      valueByPeriod(data.value?.monthly, k, (m) =>
        amountIn(series.value === 'accepted' ? m.acceptedByCurrency : m.quotedByCurrency, currency.value),
      ),
    (k, v) => {
      const n = valueByPeriod(data.value?.monthly, k, (m) => (series.value === 'accepted' ? m.acceptedCount : m.quotedCount))
      return `${periodName(k)}: ${money(v)} · ${n} ${n === 1 ? 'cotización' : 'cotizaciones'}`
    },
  ),
)

// ── Tabla por periodo ──
const PERIOD_COLUMNS: PeriodColumn[] = [
  { key: 'quotedCount', label: 'Cotizadas', hint: 'enviadas' },
  { key: 'quoted', label: 'Cotizado', hint: 'sin IGV' },
  { key: 'acceptedCount', label: 'Aceptadas' },
  { key: 'accepted', label: 'Aceptado', hint: 'sin IGV', highlight: true },
]
type Monthly = ProduccionSalesReport['monthly'][number]
/** Suma por moneda (cada moneda por separado) de los meses del periodo, o de todo si `period` es null. */
function sumByCurrency(pick: (r: Monthly) => CurrencyAmount[], period: string | null): CurrencyAmount[] {
  const map = new Map<CurrencyCode, number>()
  for (const r of data.value?.monthly ?? []) {
    if (period && !(period.length === 4 ? r.month.startsWith(period) : r.month === period)) continue
    for (const a of pick(r)) map.set(a.currency, (map.get(a.currency) ?? 0) + a.amount)
  }
  const list = [...map.entries()].map(([c, amount]) => ({ currency: c, amount: Math.round(amount * 100) / 100 }))
  return currenciesIn(list).map((c) => list.find((x) => x.currency === c)!)
}
const periodQuoted = (p: string | null) => sumByCurrency((r) => r.quotedByCurrency, p)
const periodAccepted = (p: string | null) => sumByCurrency((r) => r.acceptedByCurrency, p)
const periodCount = (p: string, k: 'quotedCount' | 'acceptedCount') => valueByPeriod(data.value?.monthly, p, (m) => m[k])

// ── Por cliente y por categoría ──
type ClientRow = ProduccionSalesReport['byClient'][number]
type CategoryRow = ProduccionSalesReport['byCategory'][number]
const clientColumns = [
  { key: 'client', label: 'Cliente', sortable: true, sortAccessor: (r: unknown) => (r as ClientRow).clientName },
  { key: 'quotedCount', label: 'Cotizadas', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as ClientRow).quotedCount },
  { key: 'acceptedCount', label: 'Aceptadas', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as ClientRow).acceptedCount },
  { key: 'quoted', label: 'Cotizado', align: 'right' as const, help: 'Monto de las cotizaciones enviadas en el periodo, sin IGV.' },
  { key: 'accepted', label: 'Aceptado', align: 'right' as const, help: 'Monto aceptado en el periodo, sin IGV.' },
]
const categoryColumns = [
  { key: 'category', label: 'Categoría', sortable: true, sortAccessor: (r: unknown) => (r as CategoryRow).category },
  { key: 'quantity', label: 'Unidades', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as CategoryRow).quantity },
  { key: 'linesCount', label: 'Líneas', help: 'Veces que la categoría aparece en cotizaciones aceptadas.', align: 'right' as const },
  { key: 'accepted', label: 'Aceptado', align: 'right' as const, help: 'Monto aceptado en el periodo, sin IGV.' },
]

const { isExporting, exportToExcel } = useExcelExport()
const joinAmounts = (list: CurrencyAmount[]) => list.map((a) => `${a.currency} ${a.amount.toFixed(2)}`).join(' · ')
async function exportExcel() {
  const d = data.value
  if (!d) return
  await exportToExcel({
    fileName: reportFileName('ventas', props.periodLabel),
    sheetName: 'Por mes',
    columns: [
      { header: 'Mes', key: 'month', width: 16 },
      { header: 'Moneda', key: 'currency', width: 9 },
      { header: 'Cotizadas', key: 'quotedCount', width: 11 },
      { header: 'Cotizado (sin IGV)', key: 'quoted', width: 18 },
      { header: 'Aceptadas', key: 'acceptedCount', width: 11 },
      { header: 'Aceptado (sin IGV)', key: 'accepted', width: 18 },
    ],
    rows: d.monthly.flatMap((m) => {
      const cs = currenciesIn(m.quotedByCurrency, m.acceptedByCurrency)
      return (cs.length ? cs : ['']).map((c) => ({
        month: periodName(m.month),
        currency: c,
        quotedCount: m.quotedCount,
        quoted: c ? amountIn(m.quotedByCurrency, c) : 0,
        acceptedCount: m.acceptedCount,
        accepted: c ? amountIn(m.acceptedByCurrency, c) : 0,
      }))
    }),
    additionalSheets: [
      {
        sheetName: 'Por cliente',
        columns: [
          { header: 'Cliente', key: 'client', width: 32 },
          { header: 'Cotizadas', key: 'quotedCount', width: 11 },
          { header: 'Aceptadas', key: 'acceptedCount', width: 11 },
          { header: 'Cotizado (sin IGV)', key: 'quoted', width: 28 },
          { header: 'Aceptado (sin IGV)', key: 'accepted', width: 28 },
        ],
        rows: d.byClient.map((c) => ({
          client: c.clientName,
          quotedCount: c.quotedCount,
          acceptedCount: c.acceptedCount,
          quoted: joinAmounts(c.quotedByCurrency),
          accepted: joinAmounts(c.acceptedByCurrency),
        })),
      },
      {
        sheetName: 'Por categoría',
        columns: [
          { header: 'Categoría', key: 'category', width: 24 },
          { header: 'Unidades', key: 'quantity', width: 11 },
          { header: 'Líneas', key: 'linesCount', width: 9 },
          { header: 'Aceptado (sin IGV)', key: 'accepted', width: 28 },
        ],
        rows: d.byCategory.map((c) => ({
          category: c.category,
          quantity: c.quantity,
          linesCount: c.linesCount,
          accepted: joinAmounts(c.acceptedByCurrency),
        })),
      },
    ],
  })
}
</script>

<template>
  <div class="space-y-5">
    <ReportSectionHeader
      title="Ventas"
      :subtitle="`Cotizado frente a aceptado, sin IGV · ${periodLabel}`"
      icon="lucide:trending-up"
      :exporting="isExporting"
      @export="exportExcel"
    >
      <template #actions>
        <BaseTabs v-if="currencyTabs.length > 1" v-model="currency" :tabs="currencyTabs" variant="segmented" />
      </template>
    </ReportSectionHeader>

    <p v-if="query.isError.value" class="text-sm text-error-500">{{ getApiErrorMessage(query.error.value) }}</p>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Cotizado" help="Cotizaciones enviadas en el periodo, sin IGV. Si una se reemplazó por otra versión, solo cuenta la última." :value="money(amountIn(data?.quoted.byCurrency, currency))" :subtitle="`${data?.quoted.count ?? 0} enviadas · sin IGV`" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:file-text" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Aceptado" help="Cotizaciones que el cliente aceptó en el periodo, sin IGV." :value="money(amountIn(data?.accepted.byCurrency, currency))" :subtitle="`${data?.accepted.count ?? 0} aceptadas · sin IGV`" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:handshake" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Tasa de aceptación" help="Aceptadas entre las que el cliente ya decidió (aceptó o rechazó). Una versión reemplazada no cuenta como rechazo." :value="pct(data?.acceptanceRate)" subtitle="aceptadas / decididas" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:gauge" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Rechazadas" help="Rechazadas por el cliente en el periodo. No cuenta las versiones reemplazadas por otra." :value="String(data?.rejected.count ?? 0)" subtitle="sin versiones reemplazadas" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:circle-x" :size="20" /></template>
      </StatsCard>
    </div>

    <MonthlyBarChart
      :title="`${series === 'accepted' ? 'Aceptado' : 'Cotizado'} por ${unit} (${currency}, sin IGV)`"
      :items="chartItems"
      :loading="query.isPending.value"
      :format-value="(v) => money(v)"
      :empty-text="`Sin cotizaciones en ${currency} en el periodo`"
    >
      <template #actions>
        <BaseTabs v-model="series" :tabs="seriesTabs" variant="segmented" />
      </template>
    </MonthlyBarChart>

    <PeriodBreakdownTable
      :periods="keys"
      :columns="PERIOD_COLUMNS"
      :has-detail="() => false"
      :loading="query.isPending.value"
      show-total
    >
      <template #cell="{ period: p, column }">
        <span v-if="column === 'quotedCount'" class="text-gray-700 dark:text-gray-300">{{ periodCount(p, 'quotedCount') || '—' }}</span>
        <span v-else-if="column === 'acceptedCount'" class="text-gray-700 dark:text-gray-300">{{ periodCount(p, 'acceptedCount') || '—' }}</span>
        <ProduccionCurrencyAmounts v-else-if="column === 'quoted'" :amounts="periodQuoted(p)" class="text-gray-500 dark:text-gray-400" />
        <span v-else class="font-semibold text-brand-500 dark:text-brand-400"><ProduccionCurrencyAmounts :amounts="periodAccepted(p)" /></span>
      </template>
      <template #total="{ column }">
        <span v-if="column === 'quotedCount'">{{ data?.quoted.count ?? 0 }}</span>
        <span v-else-if="column === 'acceptedCount'">{{ data?.accepted.count ?? 0 }}</span>
        <ProduccionCurrencyAmounts v-else-if="column === 'quoted'" :amounts="periodQuoted(null)" />
        <span v-else class="text-brand-500 dark:text-brand-400"><ProduccionCurrencyAmounts :amounts="periodAccepted(null)" /></span>
      </template>
    </PeriodBreakdownTable>

    <div class="space-y-5">
      <div>
        <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Por cliente <span class="font-normal text-gray-400">(top 10)</span></h3>
        <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <DataTable :columns="clientColumns" :data="data?.byClient ?? []" row-key="clientId" :loading="query.isFetching.value" empty-text="Sin cotizaciones en el periodo.">
            <template #row="{ row }">
              <td class="py-3 px-4 text-sm font-medium text-gray-800 dark:text-white/90">{{ (row as ClientRow).clientName }}</td>
              <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as ClientRow).quotedCount }}</td>
              <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as ClientRow).acceptedCount }}</td>
              <td class="py-3 px-4 text-sm text-right text-gray-500 dark:text-gray-400"><ProduccionCurrencyAmounts :amounts="(row as ClientRow).quotedByCurrency" /></td>
              <td class="py-3 px-4 text-sm text-right font-semibold text-brand-500 dark:text-brand-400"><ProduccionCurrencyAmounts :amounts="(row as ClientRow).acceptedByCurrency" /></td>
            </template>
          </DataTable>
        </div>
      </div>
      <div>
        <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Por categoría <span class="font-normal text-gray-400">(líneas aceptadas)</span></h3>
        <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <DataTable :columns="categoryColumns" :data="data?.byCategory ?? []" row-key="category" :loading="query.isFetching.value" empty-text="Sin líneas aceptadas en el periodo.">
            <template #row="{ row }">
              <td class="py-3 px-4 text-sm font-medium text-gray-800 dark:text-white/90">{{ (row as CategoryRow).category }}</td>
              <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as CategoryRow).quantity }}</td>
              <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as CategoryRow).linesCount }}</td>
              <td class="py-3 px-4 text-sm text-right font-semibold text-brand-500 dark:text-brand-400"><ProduccionCurrencyAmounts :amounts="(row as CategoryRow).acceptedByCurrency" /></td>
            </template>
          </DataTable>
        </div>
      </div>
    </div>
  </div>
</template>
