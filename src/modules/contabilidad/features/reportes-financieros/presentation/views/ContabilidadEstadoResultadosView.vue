<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import FinancialReportToolbar from '../components/FinancialReportToolbar.vue'
import StatementTable, { type StatementTableRow } from '../components/StatementTable.vue'
import { useFinancialReportFilters } from '../composables/useFinancialReportFilters'
import { useContabilidadIncomeStatement } from '../composables/useContabilidadFinancialStatements'
import { useContabilidadFinancialExport } from '../composables/useContabilidadFinancialExport'
import type { FinancialExportFormat } from '../../domain/financial-export.types'
import type { IncomeStatementFormat } from '../../domain/financial.types'
import { INCOME_FORMAT_HELP, INCOME_ROW_HELP } from '../../domain/report-labels'
import { formatPen, selectionSubtitle } from '../../domain/report-format'

const route = useRoute()
const router = useRouter()

const tabs = [
  { id: 'naturaleza', label: 'Por naturaleza', icon: 'lucide:layers' },
  { id: 'funcion', label: 'Por función', icon: 'lucide:network' },
] as const
type Tab = (typeof tabs)[number]['id']
const activeTab = computed<Tab>({
  get: () => (route.query.tab === 'funcion' ? 'funcion' : 'naturaleza'),
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})
const format = computed<IncomeStatementFormat>(() => (activeTab.value === 'funcion' ? 'FUNCION' : 'NATURALEZA'))

const detail = ref<'resumen' | 'cuentas'>('resumen')
const detailTabs = [
  { id: 'resumen' as const, label: 'Resumen' },
  { id: 'cuentas' as const, label: 'Con cuentas' },
]

const filters = useFinancialReportFilters()
const { query } = filters
const { data, isLoading, isFetching, isError, error, refetch } = useContabilidadIncomeStatement(query, format)
const { exportReport, exportingFormat } = useContabilidadFinancialExport()

const showPrior = computed(() => Boolean(data.value?.selection.prior))
const subtitle = computed(() =>
  selectionSubtitle(data.value?.selection, {
    entityName: filters.showEntitySelector.value ? data.value?.selection.legalName : undefined,
  }),
)

const rows = computed<StatementTableRow[]>(() =>
  (data.value?.rows ?? []).flatMap((r) => {
    const row: StatementTableRow = {
      key: r.key,
      label: r.label,
      amount: r.amount,
      priorAmount: r.priorAmount,
      kind: r.kind,
      help: INCOME_ROW_HELP[r.key],
    }
    if (detail.value !== 'cuentas' || r.kind !== 'line' || !r.accounts?.length) return [row]
    return [
      row,
      ...r.accounts.map((a) => ({
        key: `${r.key}-${a.accountId}`,
        code: a.accountCode,
        label: a.accountName,
        amount: a.amount,
        priorAmount: a.priorAmount,
        indent: 1,
      })),
    ]
  }),
)

function rowAmount(key: string) {
  return data.value?.rows.find((r) => r.key === key)?.amount ?? null
}

function onExport(fmt: FinancialExportFormat) {
  if (!query.value) return
  void exportReport({ kind: 'income-statement', format: fmt, query: query.value, statementFormat: format.value })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:trending-up"
      title="Estado de resultados"
      :subtitle="subtitle || 'Ingresos, costos y gastos del periodo'"
      :help-items="INCOME_FORMAT_HELP"
    />

    <FinancialReportToolbar :filters="filters" :exporting="exportingFormat" :can-export="Boolean(data)" @export="onExport" />

    <BaseAlert v-if="filters.missingPeriod.value" type="warning">
      El periodo elegido no existe en el calendario contable de la empresa. Créelo en Periodos o elija otro mes.
    </BaseAlert>

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <LoadingState v-if="isLoading" />

    <BaseAlert v-else-if="isError" type="error" title="No se pudo cargar el estado de resultados">
      {{ getApiErrorMessage(error) }}
      <BaseButton variant="link" size="sm" @click="refetch()">Reintentar</BaseButton>
    </BaseAlert>

    <template v-else-if="data">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" :class="{ 'opacity-60': isFetching }">
        <StatsCard compact title="Ventas netas" :help="INCOME_ROW_HELP.VENTAS_NETAS" :value="formatPen(rowAmount('VENTAS_NETAS'))">
          <template #icon><AppIcon icon="lucide:shopping-bag" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Utilidad bruta" :help="INCOME_ROW_HELP.UTILIDAD_BRUTA" :value="formatPen(rowAmount('UTILIDAD_BRUTA'))">
          <template #icon><AppIcon icon="lucide:chart-column" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Utilidad operativa" :help="INCOME_ROW_HELP.UTILIDAD_OPERATIVA" :value="formatPen(rowAmount('UTILIDAD_OPERATIVA'))">
          <template #icon><AppIcon icon="lucide:briefcase" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Resultado neto"
          :help="INCOME_ROW_HELP.RESULTADO_NETO"
          :value="formatPen(data.netIncome)"
          :subtitle="data.priorNetIncome != null ? `antes ${formatPen(data.priorNetIncome)}` : undefined"
        >
          <template #icon><AppIcon icon="lucide:trending-up" :size="20" /></template>
        </StatsCard>
      </div>

      <div :class="{ 'opacity-60': isFetching }">
        <StatementTable
          :title="data.formatLabel || (format === 'FUNCION' ? 'Por función' : 'Por naturaleza')"
          help="Formato SMV: cada subtotal suma las filas anteriores. Los costos y gastos van entre paréntesis porque reducen el resultado."
          :rows="rows"
          :show-prior="showPrior"
          :current-label="data.selection.current.label"
          :prior-label="data.selection.prior?.label"
          empty-text="Sin ingresos ni gastos en el periodo."
        >
          <template #actions>
            <BaseTabs v-model="detail" :tabs="detailTabs" variant="segmented" />
          </template>
        </StatementTable>
      </div>
    </template>
  </div>
</template>
