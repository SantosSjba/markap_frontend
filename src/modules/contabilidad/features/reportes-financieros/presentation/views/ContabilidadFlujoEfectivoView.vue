<script setup lang="ts">
import { computed } from 'vue'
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
import { useContabilidadCashFlowStatement } from '../composables/useContabilidadFinancialStatements'
import { useContabilidadFinancialExport } from '../composables/useContabilidadFinancialExport'
import type { FinancialExportFormat } from '../../domain/financial-export.types'
import type { CashFlowMethod, CashFlowSectionDTO } from '../../domain/financial.types'
import { CASH_FLOW_METHOD_HELP, CASH_FLOW_SECTION_HELP } from '../../domain/report-labels'
import { formatPen, selectionSubtitle } from '../../domain/report-format'

const route = useRoute()
const router = useRouter()

const tabs = [
  { id: 'indirecto', label: 'Método indirecto', icon: 'lucide:git-compare-arrows' },
  { id: 'directo', label: 'Método directo', icon: 'lucide:arrow-left-right' },
] as const
type Tab = (typeof tabs)[number]['id']
const activeTab = computed<Tab>({
  get: () => (route.query.tab === 'directo' ? 'directo' : 'indirecto'),
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})
const method = computed<CashFlowMethod>(() => (activeTab.value === 'directo' ? 'DIRECT' : 'INDIRECT'))

const filters = useFinancialReportFilters()
const { query } = filters
const { data, isLoading, isFetching, isError, error, refetch } = useContabilidadCashFlowStatement(query, method)
const { exportReport, exportingFormat } = useContabilidadFinancialExport()

const showPrior = computed(() => Boolean(data.value?.selection.prior))
const subtitle = computed(() =>
  selectionSubtitle(data.value?.selection, {
    entityName: filters.showEntitySelector.value ? data.value?.selection.legalName : undefined,
  }),
)

function sectionRows(section: CashFlowSectionDTO): StatementTableRow[] {
  return [
    ...section.lines.map((l) => ({
      key: `${section.activity}-${l.key}`,
      label: l.label,
      amount: l.amount,
      priorAmount: l.priorAmount,
    })),
    {
      key: `${section.activity}-total`,
      label: `Efectivo neto de ${section.label.toLowerCase()}`,
      amount: section.total,
      priorAmount: section.priorTotal,
      kind: 'subtotal' as const,
    },
  ]
}

const summaryRows = computed<StatementTableRow[]>(() => {
  const d = data.value
  if (!d) return []
  return [
    ...d.sections.map((s) => ({
      key: `sum-${s.activity}`,
      label: s.label,
      amount: s.total,
      priorAmount: s.priorTotal,
    })),
    {
      key: 'net',
      label: 'Aumento (disminución) neto de efectivo',
      amount: d.netCashChange,
      priorAmount: d.priorNetCashChange,
      kind: 'subtotal',
      help: 'Suma de las actividades de operación, inversión y financiamiento.',
    },
    {
      key: 'opening',
      label: 'Saldo de efectivo al inicio',
      amount: d.openingCash,
      priorAmount: d.priorOpeningCash,
      help: 'Saldo de caja y bancos (cuenta 10) al día anterior al inicio del periodo.',
    },
    {
      key: 'closing',
      label: 'Saldo de efectivo al final',
      amount: d.closingCash,
      priorAmount: d.priorClosingCash,
      kind: 'total',
      help: 'Saldo de caja y bancos (cuenta 10) al último día del periodo.',
    },
  ]
})

const reconcileHelp =
  'Saldo inicial + variación neta debe ser igual al saldo final de caja y bancos (cuenta 10). Si no cuadra, hay movimientos de efectivo contra cuentas que el flujo no clasifica.'

function onExport(fmt: FinancialExportFormat) {
  if (!query.value) return
  void exportReport({ kind: 'cash-flow', format: fmt, query: query.value, method: method.value })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:arrow-left-right"
      title="Flujo de efectivo"
      :subtitle="subtitle || 'Entradas y salidas de efectivo del periodo'"
      :help-items="CASH_FLOW_METHOD_HELP"
    />

    <FinancialReportToolbar :filters="filters" :exporting="exportingFormat" :can-export="Boolean(data)" @export="onExport" />

    <BaseAlert v-if="filters.missingPeriod.value" type="warning">
      El periodo elegido no existe en el calendario contable de la empresa. Créelo en Periodos o elija otro mes.
    </BaseAlert>

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <LoadingState v-if="isLoading" />

    <BaseAlert v-else-if="isError" type="error" title="No se pudo cargar el flujo de efectivo">
      {{ getApiErrorMessage(error) }}
      <BaseButton variant="link" size="sm" @click="refetch()">Reintentar</BaseButton>
    </BaseAlert>

    <template v-else-if="data">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" :class="{ 'opacity-60': isFetching }">
        <StatsCard compact title="Efectivo al inicio" help="Saldo de caja y bancos (cuenta 10) al inicio del periodo." :value="formatPen(data.openingCash)">
          <template #icon><AppIcon icon="lucide:log-in" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Variación neta" help="Operación + inversión + financiamiento." :value="formatPen(data.netCashChange)">
          <template #icon><AppIcon icon="lucide:activity" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Efectivo al final" help="Saldo de caja y bancos (cuenta 10) al final del periodo." :value="formatPen(data.closingCash)">
          <template #icon><AppIcon icon="lucide:log-out" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Cuadre con caja"
          :help="reconcileHelp"
          :value="data.reconciles ? 'Cuadra' : formatPen(data.difference)"
          :subtitle="data.reconciles ? 'con la cuenta 10' : 'diferencia'"
        >
          <template #icon>
            <AppIcon
              :icon="data.reconciles ? 'lucide:circle-check' : 'lucide:triangle-alert'"
              :size="20"
              :class="data.reconciles ? 'text-success-600!' : 'text-warning-600!'"
            />
          </template>
        </StatsCard>
      </div>

      <BaseAlert v-if="!data.reconciles" type="warning" title="El flujo no cuadra con caja y bancos">
        Saldo inicial + variación difiere del saldo final en {{ formatPen(data.difference) }}. Revise los asientos de
        caja y bancos con contrapartidas poco comunes.
      </BaseAlert>

      <div class="space-y-5" :class="{ 'opacity-60': isFetching }">
        <StatementTable
          v-for="section in data.sections"
          :key="section.activity"
          :title="section.label"
          :help="CASH_FLOW_SECTION_HELP[section.activity]"
          :rows="sectionRows(section)"
          :show-prior="showPrior"
          :current-label="data.selection.current.label"
          :prior-label="data.selection.prior?.label"
          empty-text="Sin movimientos en esta actividad."
        />
        <StatementTable
          title="Resumen y cuadre"
          :help="reconcileHelp"
          :rows="summaryRows"
          :show-prior="showPrior"
          :current-label="data.selection.current.label"
          :prior-label="data.selection.prior?.label"
        />
      </div>
    </template>
  </div>
</template>
