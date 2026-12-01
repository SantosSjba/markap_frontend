<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import MonthlyBarChart, { type MonthlyBarItem } from '@shared/presentation/components/reports/MonthlyBarChart.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadCostCentersList } from '../../../centros-costo/presentation/composables/useContabilidadCostCenters'
import FinancialReportToolbar from '../components/FinancialReportToolbar.vue'
import { useFinancialReportFilters } from '../composables/useFinancialReportFilters'
import {
  useContabilidadMonthlyIncome,
  useContabilidadReportsDashboard,
  useContabilidadTrialBalance,
} from '../composables/useContabilidadReports'
import { useContabilidadFinancialExport } from '../composables/useContabilidadFinancialExport'
import type { FinancialExportFormat } from '../../domain/financial-export.types'
import type { ContabilidadDashboardKpiDTO, TrialBalanceLineDTO } from '../../domain/reports.types'
import { KPI_META, TRIAL_BALANCE_HELP } from '../../domain/report-labels'
import {
  MONTH_LABELS,
  formatDmy,
  formatPen,
  formatStatementAmount,
  periodLabel,
  reportFileName,
  selectionSubtitle,
  toAmount,
} from '../../domain/report-format'

const route = useRoute()
const router = useRouter()

const tabs = [
  { id: 'indicadores', label: 'Indicadores', icon: 'lucide:gauge' },
  { id: 'comprobacion', label: 'Balance de comprobación', icon: 'lucide:list-checks' },
] as const
type Tab = (typeof tabs)[number]['id']
const activeTab = computed<Tab>({
  get: () => (route.query.tab === 'comprobacion' ? 'comprobacion' : 'indicadores'),
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})

const filters = useFinancialReportFilters()
const { query } = filters
const { exportReport, exportingFormat } = useContabilidadFinancialExport()
const { isExporting: exportingKpis, exportToExcel } = useExcelExport()

// ---------------------------------------------------------------- Indicadores
// Misma selección que los estados financieros (alcance, comparativo, empresa).
const { data: dashboard, isPending: loadingDash, isError: dashError, error: dashErr } =
  useContabilidadReportsDashboard(query)

const dashboardLabel = computed(() => {
  const d = dashboard.value
  if (!d) return ''
  const label = selectionSubtitle(d.selection) || d.periodLabel || periodLabel(d.year, d.month)
  return d.asOf ? `${label} · saldos al ${formatDmy(d.asOf)}` : label
})

function formatKpi(kpi: ContabilidadDashboardKpiDTO) {
  if (kpi.format === 'money') return formatPen(kpi.value)
  if (kpi.format === 'number') {
    const n = toAmount(kpi.value)
    return n == null ? kpi.value : new Intl.NumberFormat('es-PE').format(n)
  }
  if (kpi.format === 'percent') return `${kpi.value} %`
  return kpi.value
}
function kpiHelp(kpi: ContabilidadDashboardKpiDTO) {
  const help = KPI_META[kpi.key]?.help ?? kpi.hint ?? undefined
  // La etiqueta corta va en la tarjeta; la completa encabeza la ayuda
  return KPI_META[kpi.key]?.short && help ? `${kpi.label}: ${help}` : help
}
/** Subtítulo: el comparativo cuando lo hay; si no, el detalle del backend para IGV y asientos. */
function kpiSubtitle(kpi: ContabilidadDashboardKpiDTO) {
  if (kpi.priorValue != null && dashboard.value?.selection.prior) {
    return `Antes: ${formatKpi({ ...kpi, value: kpi.priorValue })}`
  }
  return kpi.key === 'igv_balance' || kpi.key === 'posted_entries' ? (kpi.hint ?? undefined) : undefined
}

// Gráfico mensual del año (una consulta; meses hasta el mes ancla)
const { loading: loadingMonthly, byPeriod } = useContabilidadMonthlyIncome(
  computed(() => filters.reportWindow.value.year),
  computed(() => filters.activeLegalEntityId.value),
  computed(() => (filters.reportWindow.value.scope === 'RANGE' ? undefined : filters.reportWindow.value.month)),
)
function bars(valueOf: (p: (typeof byPeriod.value)[number]) => number, what: string): MonthlyBarItem[] {
  return byPeriod.value.map((p) => {
    const value = valueOf(p)
    return {
      key: p.id,
      monthName: MONTH_LABELS[p.month - 1] ?? String(p.month),
      year: p.year,
      value,
      tooltip: `${periodLabel(p.year, p.month)} · ${what}: ${formatPen(value)}`,
    }
  })
}
const salesBars = computed(() => bars((p) => p.netSales, 'ventas netas'))
const incomeBars = computed(() => bars((p) => p.netIncome, 'resultado neto'))

async function exportKpis() {
  const d = dashboard.value
  if (!d) return
  await exportToExcel({
    fileName: reportFileName('kpis-contables', d.periodLabel || periodLabel(d.year, d.month)),
    sheetName: 'Indicadores',
    columns: [
      { header: 'Indicador', key: 'label', width: 30 },
      { header: 'Valor', key: 'value', width: 18 },
      { header: 'Comparativo', key: 'prior', width: 18 },
      { header: 'Detalle', key: 'hint', width: 48 },
    ],
    rows: d.kpis.map((k) => {
      const numeric = (v: string | null | undefined) =>
        v == null ? '' : k.format === 'money' || k.format === 'number' ? (toAmount(v) ?? v) : v
      return { label: k.label, value: numeric(k.value), prior: numeric(k.priorValue), hint: k.hint ?? '' }
    }),
    additionalSheets: [
      {
        sheetName: 'Por mes',
        columns: [
          { header: 'Mes', key: 'month', width: 18 },
          { header: 'Ventas netas', key: 'sales', width: 16 },
          { header: 'Resultado neto', key: 'income', width: 16 },
        ],
        rows: byPeriod.value.map((p) => ({ month: periodLabel(p.year, p.month), sales: p.netSales, income: p.netIncome })),
      },
    ],
  })
}

// ---------------------------------------------------- Balance de comprobación
const costCenterId = ref('')
const { data: costCentersData } = useContabilidadCostCentersList(ref(''))
const costCenterOptions = computed(() => [
  { value: '', label: 'Todos los centros de costo' },
  ...(costCentersData.value ?? []).map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
])
const costCenterParam = computed(() => costCenterId.value || undefined)
const {
  data: trial,
  isLoading: loadingTrial,
  isFetching: fetchingTrial,
  isError: trialError,
  error: trialErr,
} = useContabilidadTrialBalance(query, costCenterParam)

const search = ref('')
const page = ref(1)
const pageSize = ref(20)
const filteredLines = computed(() => {
  const q = search.value.trim().toLowerCase()
  const lines = trial.value?.lines ?? []
  if (!q) return lines
  return lines.filter((l) => l.accountCode.startsWith(q) || l.accountName.toLowerCase().includes(q))
})
const pagedLines = computed(() =>
  filteredLines.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value),
)
const totalPages = computed(() => Math.max(1, Math.ceil(filteredLines.value.length / pageSize.value)))
watch([search, () => trial.value, pageSize], () => (page.value = 1))

const trialColumns = [
  { key: 'account', label: 'Cuenta', sortable: true, sortAccessor: (r: unknown) => (r as TrialBalanceLineDTO).accountCode },
  { key: 'opening', label: 'Saldo inicial', align: 'right' as const, help: 'Saldo antes del inicio del periodo (deudor +, acreedor −).' },
  { key: 'debit', label: 'Debe', align: 'right' as const, help: 'Cargos del periodo.' },
  { key: 'credit', label: 'Haber', align: 'right' as const, help: 'Abonos del periodo.' },
  { key: 'balance', label: 'Saldo final', align: 'right' as const, help: 'Saldo inicial + debe − haber.' },
]

const trialSubtitle = computed(() =>
  selectionSubtitle(
    trial.value?.selection ? { ...trial.value.selection, prior: null } : null,
    { entityName: filters.showEntitySelector.value ? trial.value?.selection.legalName : undefined },
  ),
)

// ------------------------------------------------------------------- Exportar
function onExport(fmt: FinancialExportFormat) {
  if (activeTab.value === 'indicadores') {
    void exportKpis()
    return
  }
  if (!query.value) return
  void exportReport({ kind: 'trial-balance', format: fmt, query: query.value, costCenterId: costCenterParam.value })
}
const exportingNow = computed(() => (activeTab.value === 'indicadores' ? (exportingKpis.value ? 'excel' : null) : exportingFormat.value))
const pageSubtitle = computed(() =>
  activeTab.value === 'indicadores' ? dashboardLabel.value : trialSubtitle.value,
)
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:gauge"
      title="KPIs contables"
      :subtitle="pageSubtitle || 'Indicadores del periodo y balance de comprobación'"
      help="Los indicadores usan los saldos al cierre del mes elegido; el balance de comprobación usa el periodo del selector."
    />

    <FinancialReportToolbar
      :filters="filters"
      :exporting="exportingNow"
      :can-export="activeTab === 'indicadores' ? Boolean(dashboard) : Boolean(trial)"
      :hide-compare="true"
      :excel-only="activeTab === 'indicadores'"
      @export="onExport"
    >
      <FormSelect
        v-if="activeTab === 'comprobacion'"
        v-model="costCenterId"
        :options="costCenterOptions"
        class="sm:w-64"
      />
    </FinancialReportToolbar>

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <!-- Indicadores -->
    <template v-if="activeTab === 'indicadores'">
      <BaseAlert v-if="dashError" type="error" title="No se pudieron cargar los indicadores">
        {{ getApiErrorMessage(dashErr) }}
      </BaseAlert>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        <template v-if="dashboard">
          <StatsCard
            v-for="kpi in dashboard.kpis"
            :key="kpi.key"
            compact
            :title="KPI_META[kpi.key]?.short ?? kpi.label"
            :help="kpiHelp(kpi)"
            :value="formatKpi(kpi)"
            :subtitle="kpiSubtitle(kpi)"
          >
            <template #icon><AppIcon :icon="KPI_META[kpi.key]?.icon ?? 'lucide:activity'" :size="20" /></template>
          </StatsCard>
        </template>
        <template v-else-if="loadingDash && query">
          <StatsCard v-for="i in 8" :key="i" compact title="Cargando" value="" loading />
        </template>
      </div>

      <div class="grid gap-5 xl:grid-cols-2">
        <BaseCard class="block">
          <MonthlyBarChart
            title="Ventas netas por mes"
            :items="salesBars"
            :loading="loadingMonthly"
            :format-value="(v: number) => formatPen(v)"
            empty-text="Sin ventas en el año."
          />
        </BaseCard>
        <BaseCard class="block">
          <MonthlyBarChart
            title="Resultado neto por mes"
            :items="incomeBars"
            :loading="loadingMonthly"
            :format-value="(v: number) => formatPen(v)"
            empty-text="Sin resultados en el año."
          />
        </BaseCard>
      </div>
    </template>

    <!-- Balance de comprobación -->
    <template v-else>
      <BaseAlert v-if="filters.missingPeriod.value" type="warning">
        El periodo elegido no existe en el calendario contable de la empresa. Créelo en Periodos o elija otro mes.
      </BaseAlert>
      <BaseAlert v-if="trialError" type="error" title="No se pudo cargar el balance de comprobación">
        {{ getApiErrorMessage(trialErr) }}
      </BaseAlert>

      <template v-if="trial">
        <div class="grid grid-cols-2 gap-3 xl:grid-cols-4" :class="{ 'opacity-60': fetchingTrial }">
          <StatsCard compact title="Total debe" help="Suma de los cargos del periodo." :value="formatPen(trial.totalDebit)">
            <template #icon><AppIcon icon="lucide:arrow-down-to-line" :size="20" /></template>
          </StatsCard>
          <StatsCard compact title="Total haber" help="Suma de los abonos del periodo." :value="formatPen(trial.totalCredit)">
            <template #icon><AppIcon icon="lucide:arrow-up-from-line" :size="20" /></template>
          </StatsCard>
          <StatsCard compact title="Cuentas con saldo" help="Cuentas con saldo inicial o movimientos en el periodo." :value="String(trial.lines.length)">
            <template #icon><AppIcon icon="lucide:list" :size="20" /></template>
          </StatsCard>
          <StatsCard
            compact
            title="Cuadre"
            :help="trial.isAnalytical ? 'Con centro de costo el reporte es analítico: el debe y el haber no tienen que coincidir.' : 'El total del debe debe ser igual al del haber.'"
            :value="trial.isAnalytical ? 'Analítico' : trial.isBalanced ? 'Cuadra' : 'No cuadra'"
            :subtitle="trial.isAnalytical ? trial.costCenterLabel ?? undefined : undefined"
          >
            <template #icon>
              <AppIcon
                :icon="trial.isAnalytical ? 'lucide:filter' : trial.isBalanced ? 'lucide:circle-check' : 'lucide:triangle-alert'"
                :size="20"
                :class="trial.isAnalytical ? '' : trial.isBalanced ? 'text-success-600!' : 'text-warning-600!'"
              />
            </template>
          </StatsCard>
        </div>

        <BaseAlert v-if="trial.isAnalytical" type="info">
          Reporte analítico de {{ trial.costCenterLabel || 'un centro de costo' }}: solo incluye las líneas asignadas a
          ese centro, por eso el debe y el haber no tienen que coincidir.
        </BaseAlert>
        <BaseAlert v-else-if="trial.isBalanced === false" type="warning" title="El balance de comprobación no cuadra">
          Debe {{ formatPen(trial.totalDebit) }} vs. haber {{ formatPen(trial.totalCredit) }}. Revise asientos descuadrados.
        </BaseAlert>
      </template>

      <BaseCard padding="none" class="block overflow-hidden">
        <DataTable
          :columns="trialColumns"
          :data="pagedLines"
          :loading="loadingTrial"
          row-key="accountId"
          empty-text="Sin cuentas con saldo en el periodo."
        >
          <template #toolbar>
            <div class="flex w-full items-center gap-2">
              <SearchInput v-model="search" placeholder="Buscar cuenta o nombre…" class="max-w-md flex-1" />
              <HelpTooltip title="Balance de comprobación" :items="TRIAL_BALANCE_HELP" align="end" />
            </div>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-2.5 text-sm">
              <span class="mr-1.5 text-gray-400 tabular-nums dark:text-gray-500">{{ (row as TrialBalanceLineDTO).accountCode }}</span>
              {{ (row as TrialBalanceLineDTO).accountName }}
            </td>
            <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount((row as TrialBalanceLineDTO).openingBalance) }}</td>
            <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount((row as TrialBalanceLineDTO).totalDebit) }}</td>
            <td class="px-4 py-2.5 text-right text-sm tabular-nums">{{ formatStatementAmount((row as TrialBalanceLineDTO).totalCredit) }}</td>
            <td class="px-4 py-2.5 text-right text-sm font-medium tabular-nums">{{ formatStatementAmount((row as TrialBalanceLineDTO).balance) }}</td>
          </template>
          <template v-if="trial && trial.lines.length" #footer>
            <tr class="bg-gray-50 font-semibold dark:bg-gray-900">
              <td class="px-4 py-3 text-sm">Totales</td>
              <td class="px-4 py-3" />
              <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatStatementAmount(trial.totalDebit) }}</td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatStatementAmount(trial.totalCredit) }}</td>
              <td class="px-4 py-3" />
            </tr>
          </template>
        </DataTable>
        <BasePagination
          v-if="filteredLines.length > pageSize"
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total-pages="totalPages"
          :total-items="filteredLines.length"
          show-page-size
          :page-size-options="[20, 50, 100]"
        />
      </BaseCard>
    </template>
  </div>
</template>
