<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import FinancialReportToolbar from '../components/FinancialReportToolbar.vue'
import StatementTable, { type StatementTableRow } from '../components/StatementTable.vue'
import { useFinancialReportFilters } from '../composables/useFinancialReportFilters'
import { useContabilidadBalanceSheet } from '../composables/useContabilidadFinancialStatements'
import { useContabilidadFinancialExport } from '../composables/useContabilidadFinancialExport'
import type { FinancialExportFormat } from '../../domain/financial-export.types'
import type { FinancialStatementLineDTO, FinancialStatementSectionDTO } from '../../domain/financial.types'
import { BALANCE_HELP, EQUITY_LINE_HELP } from '../../domain/report-labels'
import { formatDmy, formatPen, selectionSubtitle, toAmount } from '../../domain/report-format'

const filters = useFinancialReportFilters()
const { query } = filters
const { data, isLoading, isFetching, isError, error, refetch } = useContabilidadBalanceSheet(query)
const { exportReport, exportingFormat } = useContabilidadFinancialExport()

const showPrior = computed(() => Boolean(data.value?.selection.prior))
const subtitle = computed(() =>
  selectionSubtitle(data.value?.selection, {
    asOf: true,
    entityName: filters.showEntitySelector.value ? data.value?.selection.legalName : undefined,
  }),
)
const currentLabel = computed(() => (data.value ? `Al ${formatDmy(data.value.asOf)}` : 'Actual'))
const priorLabel = computed(() => (data.value?.priorAsOf ? `Al ${formatDmy(data.value.priorAsOf)}` : 'Comparativo'))

function lineRows(lines: FinancialStatementLineDTO[], indent = 1): StatementTableRow[] {
  return lines.map((l) => ({
    key: l.accountId,
    code: l.accountCode && l.accountCode !== '—' ? l.accountCode : undefined,
    label: l.accountName,
    amount: l.amount,
    priorAmount: l.priorAmount,
    indent,
    help: EQUITY_LINE_HELP[l.accountId],
  }))
}

function groupRows(
  prefix: string,
  heading: string,
  section: FinancialStatementSectionDTO,
  totalLabel: string,
): StatementTableRow[] {
  return [
    { key: `${prefix}-h`, label: heading, amount: null, kind: 'heading' },
    ...lineRows(section.lines),
    {
      key: `${prefix}-t`,
      label: totalLabel,
      amount: section.total,
      priorAmount: section.priorTotal ?? null,
      kind: 'subtotal',
    },
  ]
}

const assetRows = computed<StatementTableRow[]>(() => {
  const d = data.value
  if (!d) return []
  return [
    ...groupRows('ac', 'Activo corriente', d.assets.current, 'Total activo corriente'),
    ...groupRows('anc', 'Activo no corriente', d.assets.nonCurrent, 'Total activo no corriente'),
    { key: 'at', label: 'Total activo', amount: d.assets.total, priorAmount: d.assets.priorTotal ?? null, kind: 'total' },
  ]
})

const liabilityEquityRows = computed<StatementTableRow[]>(() => {
  const d = data.value
  if (!d) return []
  return [
    ...groupRows('pc', 'Pasivo corriente', d.liabilities.current, 'Total pasivo corriente'),
    ...groupRows('pnc', 'Pasivo no corriente', d.liabilities.nonCurrent, 'Total pasivo no corriente'),
    { key: 'pt', label: 'Total pasivo', amount: d.liabilities.total, priorAmount: d.liabilities.priorTotal ?? null, kind: 'subtotal' },
    ...groupRows('pat', 'Patrimonio', d.equity, 'Total patrimonio'),
    {
      key: 'ppt',
      label: 'Total pasivo y patrimonio',
      amount: d.totalLiabilitiesAndEquity,
      priorAmount: d.priorTotalLiabilitiesAndEquity,
      kind: 'total',
    },
  ]
})

const hasUnclosedPriorYears = computed(() => Math.abs(toAmount(data.value?.priorYearsResult) ?? 0) > 0.004)

const balanceHelp =
  'Activo = Pasivo + Patrimonio a la fecha de corte. Si hay diferencia, revise asientos descuadrados o cuentas de balance sin tipo en el plan de cuentas.'

function onExport(format: FinancialExportFormat) {
  if (!query.value) return
  void exportReport({ kind: 'balance-sheet', format, query: query.value })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:scale"
      title="Balance general"
      :subtitle="subtitle || 'Situación financiera a la fecha de corte'"
      :help-items="BALANCE_HELP"
    />

    <FinancialReportToolbar
      :filters="filters"
      :exporting="exportingFormat"
      :can-export="Boolean(data)"
      @export="onExport"
    />

    <BaseAlert v-if="filters.missingPeriod.value" type="warning">
      El periodo elegido no existe en el calendario contable de la empresa. Créelo en Periodos o elija otro mes.
    </BaseAlert>

    <LoadingState v-if="isLoading" />

    <BaseAlert v-else-if="isError" type="error" title="No se pudo cargar el balance">
      {{ getApiErrorMessage(error) }}
      <BaseButton variant="link" size="sm" @click="refetch()">Reintentar</BaseButton>
    </BaseAlert>

    <template v-else-if="data">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" :class="{ 'opacity-60': isFetching }">
        <StatsCard compact title="Total activo" help="Todo lo que la empresa posee o le deben a la fecha de corte." :value="formatPen(data.assets.total)">
          <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Total pasivo" help="Deudas con terceros: proveedores, tributos, personal y préstamos." :value="formatPen(data.liabilities.total)">
          <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Patrimonio"
          help="Capital, reservas, resultados acumulados de años anteriores y el resultado del ejercicio."
          :value="formatPen(data.equity.total)"
          :subtitle="`resultado del ejercicio ${formatPen(data.netIncomePeriod)}`"
        >
          <template #icon><AppIcon icon="lucide:landmark" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Cuadre"
          :help="balanceHelp"
          :value="data.isBalanced ? 'Cuadra' : formatPen(data.difference)"
          :subtitle="data.isBalanced ? 'activo = pasivo + patrimonio' : 'diferencia'"
        >
          <template #icon>
            <AppIcon
              :icon="data.isBalanced ? 'lucide:circle-check' : 'lucide:triangle-alert'"
              :size="20"
              :class="data.isBalanced ? 'text-success-600!' : 'text-warning-600!'"
            />
          </template>
        </StatsCard>
      </div>

      <BaseAlert v-if="!data.isBalanced" type="warning" title="El balance no cuadra">
        Activo − (pasivo + patrimonio) = {{ formatPen(data.difference) }}. Revise los asientos del periodo y el
        tipo de las cuentas de balance en el plan de cuentas.
      </BaseAlert>
      <BaseAlert v-if="hasUnclosedPriorYears" type="info">
        Hay resultados de ejercicios anteriores por {{ formatPen(data.priorYearsResult) }} que aún no se trasladaron
        con el cierre anual: se muestran en el patrimonio para que el balance cuadre.
      </BaseAlert>

      <div class="grid gap-5 xl:grid-cols-2" :class="{ 'opacity-60': isFetching }">
        <StatementTable
          title="Activo"
          help="Bienes y derechos de la empresa, separados en corriente (se realizan en 12 meses) y no corriente."
          :rows="assetRows"
          :show-prior="showPrior"
          :current-label="currentLabel"
          :prior-label="priorLabel"
          concept-label="Cuenta"
        />
        <StatementTable
          title="Pasivo y patrimonio"
          help="Obligaciones con terceros (pasivo) y recursos propios (patrimonio), incluido el resultado del ejercicio."
          :rows="liabilityEquityRows"
          :show-prior="showPrior"
          :current-label="currentLabel"
          :prior-label="priorLabel"
          concept-label="Cuenta"
        />
      </div>
    </template>
  </div>
</template>
