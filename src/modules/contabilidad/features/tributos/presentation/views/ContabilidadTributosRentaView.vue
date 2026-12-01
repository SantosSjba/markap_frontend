<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import MonthlyBarChart, { type MonthlyBarItem } from '@shared/presentation/components/reports/MonthlyBarChart.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { MONTH_NAMES_ES, formatPeriodName, toAmount } from '../../domain/taxes.rules'
import type {
  ContabilidadIncomeTaxBracketLineDTO,
  ContabilidadIncomeTaxMonthlyTrendDTO,
  ContabilidadIncomeTaxRetentionLineDTO,
} from '../../domain/income-tax.types'
import { ADVANCES_RULE_HELP, ADVANCE_METHOD_LABELS, ADVANCE_SOURCE_LABELS, REGIME_HELP, REGIME_LABELS } from '../labels'
import { fmtDate, fmtPen, fmtPercent } from '../format'
import {
  useContabilidadIncomeTaxDetail,
  useContabilidadUpsertIncomeTaxPeriod,
} from '../composables/useContabilidadIncomeTax'

const route = useRoute()
const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodOpen = computed(() => activePeriod.value?.status === 'OPEN')
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)

const tabs = [
  { id: 'resumen', label: 'Resumen', icon: 'lucide:layout-dashboard' },
  { id: 'pagos', label: 'Pagos a cuenta', icon: 'lucide:calendar-check' },
  { id: 'retenciones', label: 'Retenciones', icon: 'lucide:hand-coins' },
  { id: 'ajustes', label: 'Ajustes', icon: 'lucide:sliders-horizontal' },
] as const
type RentaTab = (typeof tabs)[number]['id']
const activeTab = computed<RentaTab>({
  get() {
    const tab = route.query.tab
    return tabs.some((t) => t.id === tab) ? (tab as RentaTab) : 'resumen'
  },
  set(tab) {
    void router.replace({ query: { ...route.query, tab } })
  },
})

const { data: detail, isLoading, isError, error, refetch } = useContabilidadIncomeTaxDetail(periodId)
const regime = computed(() => detail.value?.taxRegime ?? 'GENERAL')
const regimeLabel = computed(() => detail.value?.taxRegimeLabel ?? REGIME_LABELS[regime.value] ?? regime.value)
const isRer = computed(() => regime.value === 'RER' || detail.value?.hasAnnualReturn === false)
const advance = computed(() => detail.value?.advancePayment ?? null)
/** «1.5% de los ingresos netos del mes» ya incluye la tasa; solo el coeficiente necesita mostrarla. */
const advanceSubtitle = computed(() => {
  const a = advance.value
  if (!a) return undefined
  return a.method === 'COEFFICIENT' ? `Coeficiente: ${fmtPercent(a.ratePercent)} de los ingresos netos del mes` : a.methodLabel
})
const methodLabel = (code?: string) => (code ? (ADVANCE_METHOD_LABELS[code] ?? code) : '—')
const ytdAdjustmentsNet = computed(() => {
  const d = detail.value
  if (!d) return 0
  return d.ytdAdjustmentsNet !== undefined ? toAmount(d.ytdAdjustmentsNet) : toAmount(d.ytdTaxableBase) - toAmount(d.ytdNetIncome)
})
const netBalance = computed(() => toAmount(detail.value?.netTaxBalanceYtd))

const monthName = (m: { year: number; month: number }) => formatPeriodName(m.year, m.month)

const advanceChart = computed<MonthlyBarItem[]>(() =>
  (detail.value?.monthlyTrend ?? []).map((m) => ({
    key: `${m.year}-${m.month}`,
    monthName: MONTH_NAMES_ES[m.month - 1] ?? m.label,
    year: m.year,
    value: toAmount(m.advancePayment),
    tooltip: `${monthName(m)}: ${fmtPen(m.advancePayment)}`,
  })),
)
const resultChart = computed<MonthlyBarItem[]>(() =>
  (detail.value?.monthlyTrend ?? []).map((m) => ({
    key: `${m.year}-${m.month}`,
    monthName: MONTH_NAMES_ES[m.month - 1] ?? m.label,
    year: m.year,
    // Resultado del mes (no el acumulado): así el «Total» del gráfico es el resultado del año
    // y «Mejor mes» es el mes con mayor utilidad. Las pérdidas no dibujan barra pero restan del total.
    value: toAmount(m.netIncome),
    tooltip: `${monthName(m)}: ${fmtPen(m.netIncome)} (acumulado ${fmtPen(m.accumulatedNetIncome)})`,
  })),
)

const trendColumns: DataTableColumn[] = [
  { key: 'month', label: 'Mes' },
  { key: 'netRevenue', label: 'Ingresos netos', align: 'right', help: 'Ventas netas del mes: base del pago a cuenta (casilla 301 del PDT 621).' },
  { key: 'method', label: 'Método', help: 'Cómo se calculó: 1% (RMT ≤ 300 UIT), coeficiente o 1.5% (el mayor) o cuota RER 1.5%.' },
  { key: 'rate', label: 'Tasa', align: 'right' },
  { key: 'advance', label: 'Pago a cuenta', align: 'right', help: 'Ingresos netos × tasa. Se declara con el PDT 621 del mes.' },
  { key: 'applied', label: 'Aplicado', align: 'right', help: ADVANCES_RULE_HELP },
  { key: 'netIncome', label: 'Resultado del mes', align: 'right', help: 'Ingresos − gastos contables del mes.' },
  { key: 'accumulated', label: 'Resultado acumulado', align: 'right', help: 'Resultado contable desde enero hasta el mes.' },
]
const bracketColumns: DataTableColumn[] = [
  { key: 'label', label: 'Tramo' },
  { key: 'base', label: 'Renta neta', align: 'right' },
  { key: 'rate', label: 'Tasa', align: 'right' },
  { key: 'tax', label: 'Impuesto', align: 'right' },
]
const retentionColumns: DataTableColumn[] = [
  { key: 'date', label: 'Fecha' },
  { key: 'counterparty', label: 'Prestador', help: 'Persona natural que emitió el recibo por honorarios.' },
  { key: 'doc', label: 'Recibo' },
  { key: 'base', label: 'Honorario', align: 'right' },
  { key: 'rate', label: 'Tasa', align: 'right' },
  { key: 'amount', label: 'Retenido', align: 'right', help: 'Se paga con el PDT 621 / PLAME del mes; no es crédito de la empresa.' },
]

// ---------------- Ajustes ----------------
const draft = reactive({
  deductibleAdjustments: '',
  nonDeductibleAdjustments: '',
  otherIncomeAdjustments: '',
  otherExpenseAdjustments: '',
  advancePaymentAmount: '',
  notes: '',
})
const blank = (v: string) => (toAmount(v) === 0 ? '' : v)
watch(
  () => detail.value?.adjustments,
  (adj) => {
    if (!adj) return
    draft.deductibleAdjustments = blank(adj.deductibleAdjustments)
    draft.nonDeductibleAdjustments = blank(adj.nonDeductibleAdjustments)
    draft.otherIncomeAdjustments = blank(adj.otherIncomeAdjustments)
    draft.otherExpenseAdjustments = blank(adj.otherExpenseAdjustments)
    draft.advancePaymentAmount = blank(adj.advancePaymentAmount)
    draft.notes = adj.notes ?? ''
  },
  { immediate: true },
)
const save = useContabilidadUpsertIncomeTaxPeriod()
function saveDraft() {
  if (!periodId.value || !periodOpen.value) return
  save.mutate({
    periodId: periodId.value,
    body: {
      deductibleAdjustments: toAmount(draft.deductibleAdjustments),
      nonDeductibleAdjustments: toAmount(draft.nonDeductibleAdjustments),
      otherIncomeAdjustments: toAmount(draft.otherIncomeAdjustments),
      otherExpenseAdjustments: toAmount(draft.otherExpenseAdjustments),
      advancePaymentAmount: toAmount(draft.advancePaymentAmount),
      notes: draft.notes.trim() || null,
    },
  })
}

// ---------------- Exportar ----------------
const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  const d = detail.value
  if (!d) return
  void exportToExcel({
    fileName: `renta_${d.ruc}_${d.year}${String(d.month).padStart(2, '0')}`,
    sheetName: 'Resumen',
    columns: [
      { header: 'Concepto', key: 'field', width: 44 },
      { header: 'Valor', key: 'value', width: 20 },
    ],
    rows: [
      { field: 'RUC', value: d.ruc },
      { field: 'Razón social', value: d.legalName },
      { field: 'Periodo', value: formatPeriodName(d.year, d.month) },
      { field: 'Régimen', value: regimeLabel.value },
      { field: `UIT ${d.uitYear ?? d.year}`, value: toAmount(d.uit) },
      { field: 'Ingresos netos del mes', value: toAmount(advance.value?.base) },
      { field: 'Método del pago a cuenta', value: advance.value?.methodLabel ?? '' },
      { field: 'Tasa %', value: toAmount(advance.value?.ratePercent) },
      { field: 'Pago a cuenta del mes', value: toAmount(advance.value?.amount) },
      { field: 'Renta neta acumulada', value: toAmount(d.ytdTaxableBase) },
      { field: 'Impuesto estimado acumulado', value: toAmount(d.ytdEstimatedTax) },
      { field: 'Resultado contable del año', value: toAmount(d.ytdNetIncome) },
      { field: 'Ajustes tributarios del año', value: ytdAdjustmentsNet.value },
      { field: 'Pagos a cuenta calculados del año', value: toAmount(d.computedAdvancePaymentsYtd) },
      { field: 'Pagos a cuenta aplicados del año', value: toAmount(d.advancePaymentsYtd) },
      { field: 'Retenciones de renta sufridas del año', value: toAmount(d.sufferedRetentionsYtdTotal) },
      { field: 'Saldo estimado del impuesto anual', value: toAmount(d.netTaxBalanceYtd) },
    ],
    additionalSheets: [
      {
        sheetName: 'Pagos a cuenta',
        columns: [
          { header: 'Mes', key: 'month', width: 18 },
          { header: 'Ingresos netos', key: 'revenue', width: 16 },
          { header: 'Método', key: 'method', width: 22 },
          { header: 'Tasa %', key: 'rate', width: 10 },
          { header: 'Pago a cuenta', key: 'advance', width: 16 },
          { header: 'Aplicado', key: 'applied', width: 16 },
          { header: 'Origen', key: 'source', width: 18 },
          { header: 'Resultado del mes', key: 'net', width: 16 },
          { header: 'Resultado acumulado', key: 'acc', width: 18 },
        ],
        rows: d.monthlyTrend.map((m) => ({
          month: monthName(m),
          revenue: toAmount(m.netRevenue),
          method: methodLabel(m.advanceMethod),
          rate: toAmount(m.advanceRatePercent),
          advance: toAmount(m.advancePayment),
          applied: toAmount(m.appliedAdvancePayment ?? m.advancePayment),
          source: ADVANCE_SOURCE_LABELS[m.appliedAdvanceSource ?? 'COMPUTED'] ?? '',
          net: toAmount(m.netIncome),
          acc: toAmount(m.accumulatedNetIncome),
        })),
      },
    ],
  })
}

const pageHelp = computed(() => [
  { term: regimeLabel.value, text: REGIME_HELP[regime.value] ?? 'Régimen configurado en Configuración › Empresa.' },
  { term: 'UIT', text: 'Unidad Impositiva Tributaria del año (2026 = S/ 5,500, DS 301-2025-EF). Define tramos y límites.' },
  { term: 'Pago a cuenta', text: 'Adelanto mensual del impuesto anual que se declara con el PDT 621. En el RER es la cuota definitiva.' },
])
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader title="Impuesto a la renta" :subtitle="`${periodName} · ${regimeLabel}`" :help-items="pageHelp">
      <template #actions>
        <BaseButton
          variant="outline"
          class="flex w-full items-center justify-center gap-2 sm:w-auto"
          :disabled="!detail"
          :loading="isExporting"
          @click="handleExport"
        >
          <ExcelIcon class="h-5 w-5" />
          Exportar
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>
    <LoadingState v-else-if="isLoading" />
    <div v-else-if="isError" class="flex flex-col items-center gap-3 py-12 text-center">
      <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </div>

    <template v-else-if="detail">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatsCard compact title="Régimen" :value="regimeLabel" :help="REGIME_HELP[regime]">
          <template #icon><AppIcon icon="lucide:scale" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          :title="`UIT ${detail.uitYear ?? detail.year}`"
          :value="fmtPen(detail.uit)"
          :subtitle="detail.uitIsProvisional ? 'provisional: UIT del año aún no publicada' : undefined"
          help="Valor de la UIT del ejercicio. Si aún no se publica, se usa la última conocida (provisional)."
        >
          <template #icon><AppIcon icon="lucide:ruler" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          :title="isRer ? 'Cuota RER del mes' : 'Pago a cuenta del mes'"
          :value="fmtPen(advance?.amount)"
          :subtitle="advanceSubtitle"
          help="Calculado automáticamente sobre los ingresos netos del mes según el régimen. Se declara con el PDT 621."
        >
          <template #icon><AppIcon icon="lucide:calendar-check" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          :title="isRer ? 'Cuotas del año' : 'Impuesto anual estimado'"
          :value="fmtPen(isRer ? detail.computedAdvancePaymentsYtd : detail.ytdEstimatedTax)"
          :help="isRer ? 'Suma de las cuotas mensuales definitivas del año.' : 'Impuesto sobre la renta neta acumulada del año, por tramos del régimen. Es una estimación: la declaración anual define el monto final.'"
        >
          <template #icon><AppIcon icon="lucide:landmark" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" />

      <!-- Resumen -->
      <div v-if="activeTab === 'resumen'" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div class="space-y-6 xl:col-span-2">
          <BaseAlert v-if="isRer" type="info" title="Régimen Especial">
            La cuota mensual de 1.5% es definitiva: no hay declaración anual ni tramos. Ingresos y compras no deben superar
            S/ 525,000 al año.
          </BaseAlert>
          <BaseCard v-else padding="none" class="block overflow-hidden">
            <div class="border-b border-gray-200 px-4 py-3 dark:border-gray-800">
              <h3 class="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
                Impuesto anual estimado por tramos
                <HelpTooltip
                  :text="regime === 'RMT' ? 'RMT: 10% sobre las primeras 15 UIT de renta neta acumulada y 29.5% sobre el exceso.' : 'Régimen General: 29.5% sobre toda la renta neta.'"
                />
              </h3>
              <p class="text-xs text-gray-500 dark:text-gray-400">Renta neta de enero a {{ periodName }}</p>
            </div>
            <DataTable :columns="bracketColumns" :data="detail.ytdTaxBrackets ?? []" row-key="label" empty-text="Sin renta neta acumulada.">
              <template #row="{ row }">
                <td class="px-4 py-3 text-sm">{{ (row as ContabilidadIncomeTaxBracketLineDTO).label }}</td>
                <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as ContabilidadIncomeTaxBracketLineDTO).base) }}</td>
                <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPercent((row as ContabilidadIncomeTaxBracketLineDTO).ratePercent) }}</td>
                <td class="px-4 py-3 text-right font-mono text-sm font-semibold">{{ fmtPen((row as ContabilidadIncomeTaxBracketLineDTO).tax) }}</td>
              </template>
            </DataTable>
          </BaseCard>
          <BaseCard class="block">
            <MonthlyBarChart
              :title="`Resultado mensual ${detail.year}`"
              :items="resultChart"
              :format-value="(v: number) => fmtPen(v)"
              empty-text="Sin resultados en el año."
            />
          </BaseCard>
        </div>
        <aside class="space-y-6 xl:sticky xl:top-24">
          <BaseCard class="block">
            <h3 class="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Saldo estimado del año</h3>
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-2">
                <dt class="inline-flex items-center gap-1 text-gray-600 dark:text-gray-300">Resultado contable del año<HelpTooltip text="Ingresos − gastos contables de enero al mes actual (mismo cálculo que el estado de resultados)." :size="13" /></dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(detail.ytdNetIncome) }}</dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="inline-flex items-center gap-1 text-gray-600 dark:text-gray-300">± Ajustes tributarios<HelpTooltip text="Suma de los ajustes registrados en cada mes del año (adiciones − deducciones). Se editan en la pestaña Ajustes de cada periodo." :size="13" /></dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(ytdAdjustmentsNet) }}</dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="inline-flex items-center gap-1 text-gray-600 dark:text-gray-300">= Renta neta acumulada<HelpTooltip text="Resultado contable del año ± ajustes tributarios registrados." :size="13" /></dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(detail.ytdTaxableBase) }}</dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="text-gray-600 dark:text-gray-300">Impuesto estimado</dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(detail.ytdEstimatedTax) }}</dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="inline-flex items-center gap-1 text-gray-600 dark:text-gray-300">− Pagos a cuenta<HelpTooltip :text="ADVANCES_RULE_HELP" :size="13" /></dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(detail.advancePaymentsYtd) }}</dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="inline-flex items-center gap-1 text-gray-600 dark:text-gray-300">− Retenciones sufridas<HelpTooltip text="Retenciones de renta que le hicieron a la empresa: son crédito contra el impuesto anual." :size="13" /></dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(detail.sufferedRetentionsYtdTotal ?? 0) }}</dd>
              </div>
              <div class="flex justify-between gap-2 border-t border-gray-200 pt-2 font-semibold dark:border-gray-800">
                <dt class="inline-flex items-center gap-1">= Saldo estimado<HelpTooltip text="Impuesto estimado − pagos a cuenta − retenciones sufridas. Positivo: impuesto por regularizar en la declaración anual. Negativo: saldo a favor estimado." :size="13" /></dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(detail.netTaxBalanceYtd) }}</dd>
              </div>
            </dl>
            <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {{ netBalance < 0 ? 'Saldo a favor estimado.' : 'Por regularizar en la declaración anual.' }}
              <template v-if="(detail.registeredAdvanceMonths ?? 0) > 0">
                Pagos a cuenta: {{ detail.registeredAdvanceMonths === 1 ? '1 mes con importe pagado registrado' : `${detail.registeredAdvanceMonths} meses con importe pagado registrado` }}; el resto, calculado
                ({{ fmtPen(detail.computedAdvancePaymentsYtd) }} calculado en total).
              </template>
            </p>
          </BaseCard>
        </aside>
      </div>

      <!-- Pagos a cuenta -->
      <div v-else-if="activeTab === 'pagos'" class="space-y-6">
        <BaseCard v-if="advance" class="block">
          <h3 class="mb-3 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
            Cálculo de {{ periodName }}
            <HelpTooltip :text="REGIME_HELP[regime]" />
          </h3>
          <dl class="grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
            <div>
              <dt class="text-xs text-gray-500 dark:text-gray-400">Ingresos netos</dt>
              <dd class="font-mono">{{ fmtPen(advance.base) }}</dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500 dark:text-gray-400">Método</dt>
              <dd>{{ advance.methodLabel }}</dd>
            </div>
            <div>
              <dt class="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">Coeficiente<HelpTooltip text="Impuesto calculado del año anterior ÷ ingresos netos del año anterior. Se compara con 1.5% y se usa el mayor." :size="12" /></dt>
              <dd class="font-mono">{{ advance.coefficient ?? 'No aplica' }}</dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500 dark:text-gray-400">Tasa aplicada</dt>
              <dd class="font-mono">{{ fmtPercent(advance.ratePercent) }}</dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500 dark:text-gray-400">Pago a cuenta</dt>
              <dd class="font-mono text-base font-semibold">{{ fmtPen(advance.amount) }}</dd>
            </div>
          </dl>
          <p v-if="regime === 'RMT'" class="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Ingresos acumulados del año: {{ fmtPen(detail.ytdNetRevenue) }}. Mientras no superen 300 UIT
            ({{ fmtPen(toAmount(detail.uit) * 300) }}) el pago a cuenta es 1%.
          </p>
        </BaseCard>
        <BaseCard class="block">
          <MonthlyBarChart
            :title="`${isRer ? 'Cuotas' : 'Pagos a cuenta'} ${detail.year}`"
            :items="advanceChart"
            :format-value="(v: number) => fmtPen(v)"
            empty-text="Sin pagos a cuenta en el año."
          />
        </BaseCard>
        <BaseCard padding="none" class="block overflow-hidden">
          <DataTable :columns="trendColumns" :data="detail.monthlyTrend" row-key="periodId" empty-text="Sin meses con movimientos.">
            <template #row="{ row }">
              <td class="px-4 py-3 text-sm whitespace-nowrap">{{ monthName(row as ContabilidadIncomeTaxMonthlyTrendDTO) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as ContabilidadIncomeTaxMonthlyTrendDTO).netRevenue ?? 0) }}</td>
              <td class="px-4 py-3 text-sm">{{ methodLabel((row as ContabilidadIncomeTaxMonthlyTrendDTO).advanceMethod) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPercent((row as ContabilidadIncomeTaxMonthlyTrendDTO).advanceRatePercent ?? 0) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm font-semibold">{{ fmtPen((row as ContabilidadIncomeTaxMonthlyTrendDTO).advancePayment ?? 0) }}</td>
              <td class="px-4 py-3 text-right text-sm">
                <span class="block font-mono">{{ fmtPen((row as ContabilidadIncomeTaxMonthlyTrendDTO).appliedAdvancePayment ?? (row as ContabilidadIncomeTaxMonthlyTrendDTO).advancePayment ?? 0) }}</span>
                <span class="block text-xs text-gray-400">{{ ADVANCE_SOURCE_LABELS[(row as ContabilidadIncomeTaxMonthlyTrendDTO).appliedAdvanceSource ?? 'COMPUTED'] }}</span>
              </td>
              <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as ContabilidadIncomeTaxMonthlyTrendDTO).netIncome) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as ContabilidadIncomeTaxMonthlyTrendDTO).accumulatedNetIncome) }}</td>
            </template>
          </DataTable>
        </BaseCard>
      </div>

      <!-- Retenciones -->
      <div v-else-if="activeTab === 'retenciones'" class="space-y-6">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatsCard compact title="Practicadas del mes" :value="fmtPen(detail.retentionsPeriodTotal)" help="Retenciones de cuarta categoría (8%) que la empresa hizo a prestadores. Se pagan a SUNAT; no son crédito propio.">
            <template #icon><AppIcon icon="lucide:arrow-up-right" :size="20" /></template>
          </StatsCard>
          <StatsCard compact title="Practicadas del año" :value="fmtPen(detail.retentionsYtdTotal)" help="Acumulado de enero al mes actual.">
            <template #icon><AppIcon icon="lucide:calendar-range" :size="20" /></template>
          </StatsCard>
          <StatsCard compact title="Sufridas del año" :value="fmtPen(detail.sufferedRetentionsYtdTotal ?? 0)" help="Retenciones de renta que le hicieron a la empresa: se descuentan del impuesto anual.">
            <template #icon><AppIcon icon="lucide:arrow-down-left" :size="20" /></template>
          </StatsCard>
        </div>
        <BaseCard padding="none" class="block overflow-hidden">
          <DataTable :columns="retentionColumns" :data="detail.retentionsPeriod" row-key="id" :empty-text="`Sin retenciones de cuarta categoría en ${periodName}.`">
            <template #row="{ row }">
              <td class="px-4 py-3 text-sm whitespace-nowrap">{{ fmtDate((row as ContabilidadIncomeTaxRetentionLineDTO).issueDate) }}</td>
              <td class="px-4 py-3 text-sm">
                <span class="block">{{ (row as ContabilidadIncomeTaxRetentionLineDTO).counterpartyName }}</span>
                <span class="block font-mono text-xs text-gray-400">{{ (row as ContabilidadIncomeTaxRetentionLineDTO).counterpartyRuc }}</span>
              </td>
              <td class="px-4 py-3 font-mono text-sm">{{ (row as ContabilidadIncomeTaxRetentionLineDTO).documentRef ?? '—' }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as ContabilidadIncomeTaxRetentionLineDTO).taxableBase) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPercent((row as ContabilidadIncomeTaxRetentionLineDTO).ratePercent) }}</td>
              <td class="px-4 py-3 text-right font-mono text-sm font-semibold">{{ fmtPen((row as ContabilidadIncomeTaxRetentionLineDTO).amount) }}</td>
            </template>
          </DataTable>
        </BaseCard>
      </div>

      <!-- Ajustes -->
      <form v-else class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="saveDraft">
        <div class="space-y-6 xl:col-span-2">
          <FormSectionCard title="Ajustes tributarios" subtitle="Diferencias entre el resultado contable y la renta neta" help="Adiciones y deducciones de la renta neta (TUO LIR). Afectan el impuesto anual estimado, no el pago a cuenta.">
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormInput v-model="draft.nonDeductibleAdjustments" type="number" step="0.01" label="Gastos no deducibles (adición)" help="Gastos contables que la ley no acepta (multas, gastos sin sustento, exceso de límites). Aumentan la renta neta." :disabled="!periodOpen" />
              <FormInput v-model="draft.deductibleAdjustments" type="number" step="0.01" label="Deducciones adicionales" help="Deducciones permitidas que no están en la contabilidad (p. ej. depreciación tributaria mayor). Reducen la renta neta." :disabled="!periodOpen" />
              <FormInput v-model="draft.otherIncomeAdjustments" type="number" step="0.01" label="Otros ingresos gravados" help="Ingresos gravados no registrados como ingreso contable del periodo." :disabled="!periodOpen" />
              <FormInput v-model="draft.otherExpenseAdjustments" type="number" step="0.01" label="Otros gastos deducibles" help="Gastos deducibles que no figuran en la contabilidad del periodo." :disabled="!periodOpen" />
            </div>
          </FormSectionCard>
          <FormSectionCard title="Pago a cuenta pagado" subtitle="Lo efectivamente pagado con el PDT 621">
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormInput
                v-model="draft.advancePaymentAmount"
                type="number"
                step="0.01"
                min="0"
                label="Importe pagado (S/)"
                :hint="advance ? `Calculado: ${fmtPen(advance.amount)}` : undefined"
                help="El sistema calcula el pago a cuenta. Registre aquí lo que efectivamente se pagó si difiere (por ejemplo, por suspensión o modificación del coeficiente)."
                :disabled="!periodOpen"
              />
              <FormTextarea v-model="draft.notes" label="Notas" :rows="2" :disabled="!periodOpen" />
            </div>
          </FormSectionCard>
        </div>
        <aside class="space-y-4 xl:sticky xl:top-24">
          <BaseCard class="block">
            <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">{{ periodName }}</h3>
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Resultado contable</dt><dd class="font-mono">{{ fmtPen(detail.netIncomeBeforeTax) }}</dd></div>
              <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Renta neta del mes</dt><dd class="font-mono">{{ fmtPen(detail.taxableBase) }}</dd></div>
              <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Saldo cuenta 4017</dt><dd class="font-mono">{{ fmtPen(detail.rentaAccountBalance) }}</dd></div>
            </dl>
            <BaseAlert v-if="!periodOpen" type="info" class="mt-3">El periodo no está abierto: los ajustes son de solo lectura.</BaseAlert>
          </BaseCard>
          <BaseButton v-if="canWrite" type="submit" variant="primary" block icon="lucide:save" :loading="save.isPending.value" :disabled="!periodOpen" loading-text="Guardando...">
            Guardar ajustes
          </BaseButton>
        </aside>
      </form>
    </template>
  </div>
</template>
