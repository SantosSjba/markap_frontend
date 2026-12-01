<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import {
  buildIgvCarryForward,
  buildIgvLiquidationLines,
  formatPeriodName,
  toAmount,
  type IgvCarryForwardRow,
} from '../../domain/taxes.rules'
import { IGV_LINE_META, IPM_HELP, PRACTICED_HELP } from '../labels'
import { fmtPen } from '../format'
import { useContabilidadTaxDashboard, useFetchContabilidadPdt621Export } from '../composables/useContabilidadTaxes'

const fetchPdt621 = useFetchContabilidadPdt621Export()
const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)

const { data, isLoading, isError, error, refetch } = useContabilidadTaxDashboard(periodId)
const summary = computed(() => data.value?.summary ?? null)
const lines = computed(() => (summary.value ? buildIgvLiquidationLines(summary.value) : []))
const carryRows = computed(() => (summary.value ? buildIgvCarryForward(summary.value) : []))
const hasFavor = computed(() => toAmount(summary.value?.balanceInFavor) > 0)

const igvOnly = computed(() => summary.value?.igvOnlyPercent ?? data.value?.igvOnlyPercent ?? 0)
const ipm = computed(() => summary.value?.ipmPercent ?? data.value?.ipmPercent ?? 0)
const total = computed(() => summary.value?.igvPercent ?? data.value?.igvPercent ?? 0)

const splitRows = computed(() => {
  const s = summary.value?.split
  if (!s) return []
  return [
    { key: 'debit', label: 'Débito fiscal', igv: s.debit.igv, ipm: s.debit.ipm, help: 'Parte IGV (40111) e IPM (40112) del débito de ventas.' },
    { key: 'credit', label: 'Crédito fiscal', igv: s.credit.igv, ipm: s.credit.ipm, help: 'Parte IGV e IPM del crédito de compras.' },
    { key: 'payable', label: 'Por pagar', igv: s.payable.igv, ipm: s.payable.ipm, help: 'Lo que se paga de cada tributo; el PDT 621 los declara juntos.' },
  ]
})

const carryColumns: DataTableColumn[] = [
  { key: 'concept', label: 'Concepto' },
  { key: 'previous', label: 'Saldo anterior', align: 'right', help: 'Importe no aplicado en meses anteriores (arrastre).' },
  { key: 'period', label: 'Del periodo', align: 'right', help: 'Sufridas registradas en este mes.' },
  { key: 'applied', label: 'Aplicadas', align: 'right', help: 'Lo usado para pagar el IGV propio de este mes (hasta agotarlo).' },
  { key: 'carry', label: 'Arrastre', align: 'right', help: 'Saldo anterior + del periodo − aplicadas: pasa al mes siguiente (o se pide en devolución).' },
]
const carryLabel = (row: IgvCarryForwardRow) =>
  row.key === 'perceptions' ? 'Percepciones sufridas' : 'Retenciones sufridas'

const { exportToExcel, isExporting } = useExcelExport()
async function exportPdt621() {
  if (!activePeriod.value) return
  try {
    const payload = await fetchPdt621(activePeriod.value.id)
    const s = payload.igvSummary
    const rows = buildIgvLiquidationLines(s).map((l) => ({ field: IGV_LINE_META[l.key].label, value: l.amount }))
    await exportToExcel({
      fileName: `PDT621_${payload.ruc}_${payload.year}${String(payload.month).padStart(2, '0')}`,
      sheetName: 'Liquidación IGV',
      columns: [
        { header: 'Concepto', key: 'field', width: 44 },
        { header: 'Importe (S/)', key: 'value', width: 18 },
      ],
      rows: [
        { field: 'RUC', value: payload.ruc },
        { field: 'Razón social', value: payload.legalName },
        { field: 'Periodo', value: formatPeriodName(payload.year, payload.month) },
        { field: 'Tasa total (IGV + IPM) %', value: s.igvPercent },
        { field: 'Tasa IGV %', value: s.igvOnlyPercent },
        { field: 'Tasa IPM %', value: s.ipmPercent },
        { field: 'Base imponible ventas', value: toAmount(s.salesTaxableBase) },
        { field: 'Base imponible compras', value: toAmount(s.purchaseTaxableBase) },
        ...rows,
        { field: 'IGV por pagar (40111)', value: toAmount(s.split.payable.igv) },
        { field: 'IPM por pagar (40112)', value: toAmount(s.split.payable.ipm) },
      ],
      additionalSheets: [
        {
          sheetName: 'Sufridas y practicadas',
          columns: [
            { header: 'Concepto', key: 'field', width: 48 },
            { header: 'Importe (S/)', key: 'value', width: 18 },
          ],
          rows: [
            { field: 'Percepciones sufridas — saldo anterior', value: toAmount(s.previousPerceptionsBalance) },
            { field: 'Percepciones sufridas — del periodo', value: toAmount(s.perceptionsIgv) },
            { field: 'Percepciones sufridas — aplicadas', value: toAmount(s.perceptionsApplied) },
            { field: 'Percepciones sufridas — arrastre', value: toAmount(s.perceptionsCarryForward) },
            { field: 'Retenciones sufridas — saldo anterior', value: toAmount(s.previousRetentionsBalance) },
            { field: 'Retenciones sufridas — del periodo', value: toAmount(s.retentionsIgv) },
            { field: 'Retenciones sufridas — aplicadas', value: toAmount(s.retentionsApplied) },
            { field: 'Retenciones sufridas — arrastre', value: toAmount(s.retentionsCarryForward) },
            { field: 'Retenciones IGV practicadas (PDT 626)', value: toAmount(payload.retencionesTotal) },
            { field: 'Percepciones practicadas (PDT 697)', value: toAmount(payload.percepcionesTotal) },
            { field: 'Retenciones renta 4.ª categoría practicadas', value: toAmount(payload.retencionesRenta4taTotal) },
            { field: 'Detracciones del periodo', value: toAmount(payload.detraccionesTotal) },
          ],
        },
      ],
    })
  } catch (e) {
    void markapAlert.toast.error('No se pudo exportar', getApiErrorMessage(e))
  }
}

const pageHelp = [
  { term: 'Débito fiscal', text: 'IGV + IPM de sus ventas: lo que la empresa cobró por cuenta del Estado.' },
  { term: 'Crédito fiscal', text: 'IGV + IPM de sus compras con factura: se descuenta del débito.' },
  { term: 'IGV e IPM', text: IPM_HELP },
  { term: 'Sufridas', text: 'Percepciones y retenciones que le hicieron terceros: se aplican contra el IGV propio, con arrastre del saldo.' },
  { term: 'Practicadas', text: PRACTICED_HELP },
]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader title="Liquidación de IGV" :subtitle="`${periodName} · débito, crédito y saldos del PDT 621`" :help-items="pageHelp">
      <template #actions>
        <BaseButton
          variant="outline"
          class="flex w-full items-center justify-center gap-2 sm:w-auto"
          :disabled="!activePeriod"
          :loading="isExporting"
          @click="exportPdt621"
        >
          <ExcelIcon class="h-5 w-5" />
          Exportar PDT 621
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>
    <LoadingState v-else-if="isLoading" />
    <div v-else-if="isError" class="flex flex-col items-center gap-3 py-12 text-center">
      <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </div>

    <template v-else-if="summary">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatsCard compact title="Débito fiscal neto" :value="fmtPen(summary.netDebitIgv)" :help="IGV_LINE_META.netDebit.help">
          <template #icon><AppIcon icon="lucide:arrow-up-right" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Crédito fiscal neto" :value="fmtPen(summary.netCreditIgv)" :help="IGV_LINE_META.netCredit.help">
          <template #icon><AppIcon icon="lucide:arrow-down-left" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="IGV a pagar" :value="fmtPen(summary.balanceToPay)" :help="IGV_LINE_META.balanceToPay.help">
          <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Saldo a favor"
          :value="fmtPen(summary.balanceInFavor)"
          subtitle="pasa al mes siguiente"
          :help="IGV_LINE_META.balanceInFavor.help"
        >
          <template #icon><AppIcon icon="lucide:piggy-bank" :size="20" /></template>
        </StatsCard>
      </div>

      <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <BaseCard padding="none" class="block overflow-hidden xl:col-span-2">
          <div class="border-b border-gray-200 px-4 py-3 dark:border-gray-800">
            <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Liquidación del periodo</h3>
            <p class="text-xs text-gray-500 dark:text-gray-400">Tasa total {{ total }}% (tributo 1000 en el comprobante)</p>
          </div>
          <ul class="divide-y divide-gray-100 dark:divide-gray-800">
            <li
              v-for="line in lines"
              :key="line.key"
              class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
              :class="{
                'bg-gray-50 font-medium dark:bg-white/[0.03]': line.kind === 'subtotal',
                'bg-brand-50 font-semibold dark:bg-brand-500/10': line.kind === 'total',
                hidden: line.key === 'balanceInFavor' && !hasFavor,
              }"
            >
              <span class="flex min-w-0 items-center gap-1.5" :class="line.kind === 'line' ? 'pl-3' : ''">
                <span class="w-4 shrink-0 text-center font-mono text-gray-400">{{ line.sign === '=' ? '=' : line.sign === '-' ? '−' : '+' }}</span>
                <span class="min-w-0 text-gray-700 dark:text-gray-300">{{ IGV_LINE_META[line.key].label }}</span>
                <HelpTooltip :text="IGV_LINE_META[line.key].help" side="top" />
              </span>
              <span class="shrink-0 font-mono tabular-nums text-gray-800 dark:text-white/90">{{ fmtPen(line.amount) }}</span>
            </li>
          </ul>
        </BaseCard>

        <aside class="space-y-6 xl:sticky xl:top-24">
          <BaseCard class="block">
            <div class="mb-3 flex items-center gap-1.5">
              <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">IGV e IPM</h3>
              <HelpTooltip :text="IPM_HELP" />
            </div>
            <p class="mb-3 text-xs text-gray-500 dark:text-gray-400">
              {{ total }}% = {{ igvOnly }}% IGV + {{ ipm }}% IPM (Ley 32387)
            </p>
            <!-- Lista apilada (no tabla): en la columna lateral de 1366 px una tabla de 3 columnas se recortaba. -->
            <ul class="divide-y divide-gray-100 text-sm dark:divide-gray-800">
              <li v-for="row in splitRows" :key="row.key" class="py-2">
                <span class="inline-flex min-w-0 items-center gap-1 text-gray-700 dark:text-gray-300">{{ row.label }}<HelpTooltip :text="row.help" :size="13" /></span>
                <div class="mt-1 grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                  <div class="flex min-w-0 justify-between gap-2">
                    <span class="text-xs text-gray-500 dark:text-gray-400">IGV {{ igvOnly }}%</span>
                    <span class="font-mono tabular-nums">{{ fmtPen(row.igv) }}</span>
                  </div>
                  <div class="flex min-w-0 justify-between gap-2">
                    <span class="text-xs text-gray-500 dark:text-gray-400">IPM {{ ipm }}%</span>
                    <span class="font-mono tabular-nums">{{ fmtPen(row.ipm) }}</span>
                  </div>
                </div>
              </li>
            </ul>
          </BaseCard>

          <BaseCard class="block">
            <div class="mb-3 flex items-center gap-1.5">
              <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Practicadas (se declaran aparte)</h3>
              <HelpTooltip :text="PRACTICED_HELP" />
            </div>
            <dl class="space-y-2 text-sm">
              <div class="flex items-center justify-between gap-2">
                <dt class="inline-flex items-center gap-1 text-gray-600 dark:text-gray-300">
                  Retenciones IGV · PDT 626
                  <HelpTooltip text="Retenciones de 3% que la empresa hizo a sus proveedores como agente de retención. Se pagan con el PDT 626, no reducen su IGV." :size="13" />
                </dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(summary.practiced.retentionsPdt626) }}</dd>
              </div>
              <div class="flex items-center justify-between gap-2">
                <dt class="inline-flex items-center gap-1 text-gray-600 dark:text-gray-300">
                  Percepciones · PDT 697
                  <HelpTooltip text="Percepciones que la empresa cobró a sus clientes como agente de percepción. Se pagan con el PDT 697." :size="13" />
                </dt>
                <dd class="font-mono tabular-nums">{{ fmtPen(summary.practiced.perceptionsPdt697) }}</dd>
              </div>
            </dl>
            <div class="mt-4 flex flex-wrap gap-2">
              <BaseButton variant="outline" size="sm" :to="{ name: 'contabilidad-tributos-retenciones' }">Retenciones</BaseButton>
              <BaseButton variant="outline" size="sm" :to="{ name: 'contabilidad-tributos-percepciones' }">Percepciones</BaseButton>
            </div>
          </BaseCard>
        </aside>
      </div>

      <BaseCard padding="none" class="block overflow-hidden">
        <div class="border-b border-gray-200 px-4 py-3 dark:border-gray-800">
          <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Percepciones y retenciones sufridas</h3>
          <p class="text-xs text-gray-500 dark:text-gray-400">Se aplican contra el IGV propio; lo no aplicado se arrastra al mes siguiente</p>
        </div>
        <DataTable :columns="carryColumns" :data="carryRows" row-key="key" empty-text="Sin percepciones ni retenciones sufridas.">
          <template #row="{ row }">
            <td class="px-4 py-3 text-sm font-medium">{{ carryLabel(row as IgvCarryForwardRow) }}</td>
            <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as IgvCarryForwardRow).previous) }}</td>
            <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as IgvCarryForwardRow).period) }}</td>
            <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPen((row as IgvCarryForwardRow).applied) }}</td>
            <td class="px-4 py-3 text-right font-mono text-sm font-semibold">{{ fmtPen((row as IgvCarryForwardRow).carryForward) }}</td>
          </template>
        </DataTable>
      </BaseCard>
    </template>

    <BaseAlert v-else type="info">No hay datos de IGV para {{ periodName }}.</BaseAlert>
  </div>
</template>
