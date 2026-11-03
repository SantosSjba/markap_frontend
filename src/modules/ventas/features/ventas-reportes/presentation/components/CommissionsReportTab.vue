<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import TableBodySkeleton from '@shared/presentation/components/ui/TableBodySkeleton.vue'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@shared/presentation/ui/table'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { formatCurrency, formatShortDate } from '@shared/utils/formatters'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import CompanyAccountTotalsList from '@modules/company-accounts/presentation/components/CompanyAccountTotalsList.vue'
import type { CompanyCommission } from '../../../ventas-finanzas/domain/finanzas.types'
import type { VentasAgentPayoutRow, VentasSummaryParams } from '../../domain/reportes.types'
import { useVentasCommissionsReport } from '../composables/useVentasReportes'
import { periodKeys, periodName, sortCurrencies } from '../utils/report-period'
/**
 * Pestaña «Comisiones» de Ventas (como «Comisiones de alquileres»): por mes del periodo,
 * lo que cobró la inmobiliaria (en el mes de su fecha de cobro), lo pagado a asesores y el
 * neto; al desplegar un mes se ve cada cobro y pago con la cuenta de la empresa.
 * Soles y dólares nunca se suman.
 */
const props = defineProps<{ params: VentasSummaryParams; periodLabel: string }>()
const router = useRouter()
const range = computed(() => ({ startDate: props.params.startDate, endDate: props.params.endDate }))
const query = useVentasCommissionsReport(range)
const data = computed(() => query.data.value)

const collectedItems = computed(() => data.value?.companyCollected.items ?? [])
const pendingItems = computed(() => data.value?.companyPending.items ?? [])
const payoutItems = computed(() => data.value?.agentPayouts.items ?? [])

/** Mes (AAAA-MM) o año (AAAA) de una fecha, según el detalle del periodo */
const periodOf = (date: string) => (props.params.granularity === 'year' ? date.slice(0, 4) : date.slice(0, 7))
const collectedIn = (period: string, currency: string) =>
  collectedItems.value.filter((c) => c.currency === currency && !!c.paidAt && periodOf(c.paidAt) === period)
const pendingIn = (period: string, currency: string) =>
  pendingItems.value.filter((c) => c.currency === currency && periodOf(c.closing.closedAt) === period)
const payoutsIn = (period: string, currency: string) =>
  payoutItems.value.filter((p) => p.currency === currency && periodOf(p.paidAt) === period)

interface CurrencyTotals {
  currency: string
  collectedCount: number
  collected: number
  payoutCount: number
  payouts: number
  pending: number
  net: number
}
const round2 = (n: number) => Math.round(n * 100) / 100
const sum = (list: { amount: number }[]) => round2(list.reduce((s, x) => s + x.amount, 0))
function totalsOf(
  currency: string,
  collected: CompanyCommission[],
  payouts: VentasAgentPayoutRow[],
  pending: CompanyCommission[],
): CurrencyTotals {
  const c = sum(collected)
  const p = sum(payouts)
  return {
    currency,
    collectedCount: collected.length,
    collected: c,
    payoutCount: payouts.length,
    payouts: p,
    pending: sum(pending),
    net: round2(c - p),
  }
}

// ── Moneda que se muestra: una sola o ambas, cada una en su línea (como en Alquileres) ──
const CURRENCY_NAMES: Record<string, string> = { PEN: 'Soles', USD: 'Dólares', EUR: 'Euros' }
const currencyName = (code: string) => CURRENCY_NAMES[code] ?? code
const availableCurrencies = computed(() => {
  const list = sortCurrencies([
    ...collectedItems.value.map((c) => c.currency),
    ...pendingItems.value.map((c) => c.currency),
    ...payoutItems.value.map((p) => p.currency),
  ])
  return list.length ? list : ['PEN']
})
type CurrencyView = 'ALL' | string
const CURRENCY_VIEW_KEY = 'markap.ventas.reportes.comisiones.moneda'
function readCurrencyView(): CurrencyView {
  try {
    return localStorage.getItem(CURRENCY_VIEW_KEY) || 'PEN'
  } catch {
    return 'PEN'
  }
}
const currencyView = ref<CurrencyView>(readCurrencyView())
watch(currencyView, (value) => {
  try {
    localStorage.setItem(CURRENCY_VIEW_KEY, value)
  } catch {
    /* almacenamiento no disponible: la preferencia dura la sesión */
  }
})
const currencyTabs = computed(() => [
  ...availableCurrencies.value.map((code) => ({ id: code, label: currencyName(code) })),
  ...(availableCurrencies.value.length > 1 ? [{ id: 'ALL', label: 'Ambas' }] : []),
])
/** Monedas visibles; si la elegida no tiene movimiento en el periodo, se usa la primera */
const viewCurrencies = computed(() => {
  if (currencyView.value === 'ALL' && availableCurrencies.value.length > 1) return availableCurrencies.value
  return availableCurrencies.value.includes(currencyView.value)
    ? [currencyView.value]
    : availableCurrencies.value.slice(0, 1)
})

/** Totales del periodo por moneda visible */
const periodTotals = computed(() =>
  viewCurrencies.value.map((currency) =>
    totalsOf(
      currency,
      collectedItems.value.filter((c) => c.currency === currency),
      payoutItems.value.filter((p) => p.currency === currency),
      pendingItems.value.filter((c) => c.currency === currency),
    ),
  ),
)

// ── Filas por mes (o por año en «Todo») ──
const periods = computed(() =>
  periodKeys(props.params, [
    ...collectedItems.value.flatMap((c) => (c.paidAt ? [periodOf(c.paidAt)] : [])),
    ...payoutItems.value.map((p) => periodOf(p.paidAt)),
    ...pendingItems.value.map((c) => periodOf(c.closing.closedAt)),
  ]),
)
const periodRowTotals = (period: string, currency: string) =>
  totalsOf(currency, collectedIn(period, currency), payoutsIn(period, currency), pendingIn(period, currency))

/** Monedas del periodo con movimiento (sin repetir ceros); una sola si no hubo */
function rowCurrencies(period: string): string[] {
  const withData = viewCurrencies.value.filter((c) => {
    const t = periodRowTotals(period, c)
    return t.collectedCount || t.payoutCount || t.pending
  })
  return withData.length ? withData : viewCurrencies.value.slice(0, 1)
}

/** Columnas de montos en orden: ingreso, salida, neto y por cobrar */
type AmountKey = 'collected' | 'payouts' | 'net' | 'pending'
const AMOUNT_COLUMNS: { key: AmountKey; kind: 'income' | 'deduction' | 'utility' | 'muted' }[] = [
  { key: 'collected', kind: 'income' },
  { key: 'payouts', kind: 'deduction' },
  { key: 'net', kind: 'utility' },
  { key: 'pending', kind: 'muted' },
]
function amountText(kind: string, value: number, currency: string) {
  return kind === 'deduction' && value ? `− ${formatCurrency(value, currency)}` : formatCurrency(value, currency)
}
function amountClass(kind: string, value: number) {
  if (kind === 'deduction' || kind === 'muted') return 'text-gray-500 dark:text-gray-400'
  if (kind === 'utility' && value < 0) return 'font-semibold text-error-500 dark:text-error-400'
  return 'font-semibold text-brand-500 dark:text-brand-400'
}

const expandedPeriod = ref<string | null>(null)
watch(
  () => [props.params.startDate, props.params.endDate],
  () => (expandedPeriod.value = null),
)
function canExpand(period: string) {
  return viewCurrencies.value.some((c) => {
    const t = periodRowTotals(period, c)
    return t.collectedCount || t.payoutCount || t.pending
  })
}
function toggle(period: string) {
  if (!canExpand(period)) return
  expandedPeriod.value = expandedPeriod.value === period ? null : period
}

const saleCode = (c: CompanyCommission) => c.closing.saleProcess?.code ?? c.closing.property.code
function goToSale(saleProcessId: string | null | undefined) {
  if (saleProcessId) void router.push({ name: 'ventas-proceso-detalle', params: { id: saleProcessId } })
}

// ── Cuentas de la empresa del periodo ──
const incomeByAccount = computed(() =>
  (data.value?.companyCollected.byAccount ?? []).filter((t) => viewCurrencies.value.includes(t.currency)),
)
const payoutsByAccount = computed(() =>
  (data.value?.agentPayouts.byAccount ?? []).filter((t) => viewCurrencies.value.includes(t.currency)),
)

const { isExporting, exportToExcel } = useExcelExport()
async function exportExcel() {
  const d = data.value
  if (!d) return
  await exportToExcel({
    fileName: `comisiones_ventas_${props.periodLabel.replace(/\s+/g, '_')}`,
    sheetName: 'Comisiones por mes',
    columns: [
      { header: 'Periodo', key: 'period', width: 16 },
      { header: 'Moneda', key: 'currency', width: 9 },
      { header: 'Comisiones cobradas', key: 'collectedCount', width: 18 },
      { header: 'Ingreso (cobrado)', key: 'collected', width: 18 },
      { header: 'Pagos a asesores', key: 'payoutCount', width: 16 },
      { header: 'Pagado a asesores', key: 'payouts', width: 18 },
      { header: 'Neto', key: 'net', width: 16 },
      { header: 'Por cobrar (ventas del mes)', key: 'pending', width: 24 },
    ],
    rows: periods.value.flatMap((period) =>
      availableCurrencies.value
        .map((currency) => periodRowTotals(period, currency))
        .filter((t) => t.collectedCount || t.payoutCount || t.pending)
        .map((t) => ({ period: periodName(period), ...t })),
    ),
    additionalSheets: [
      {
        sheetName: 'Cobros inmobiliaria',
        columns: [
          { header: 'Fecha de cobro', key: 'paidAt', width: 14 },
          { header: 'Venta', key: 'sale', width: 34 },
          { header: 'Comprador', key: 'buyer', width: 26 },
          { header: 'Moneda', key: 'currency', width: 9 },
          { header: 'Comisión', key: 'amount', width: 14 },
          { header: 'Cuenta de ingreso', key: 'account', width: 34 },
        ],
        rows: d.companyCollected.items.map((c) => ({
          paidAt: c.paidAt ? formatShortDate(c.paidAt) : '',
          sale: saleCode(c),
          buyer: c.closing.buyer.fullName,
          currency: c.currency,
          amount: c.amount,
          account: c.account?.label ?? 'Sin cuenta registrada',
        })),
      },
      {
        sheetName: 'Por cobrar',
        columns: [
          { header: 'Fecha de cierre', key: 'closedAt', width: 14 },
          { header: 'Venta', key: 'sale', width: 34 },
          { header: 'Comprador', key: 'buyer', width: 26 },
          { header: 'Moneda', key: 'currency', width: 9 },
          { header: 'Comisión', key: 'amount', width: 14 },
          { header: 'Cobro estimado', key: 'dueDate', width: 14 },
        ],
        rows: d.companyPending.items.map((c) => ({
          closedAt: formatShortDate(c.closing.closedAt),
          sale: saleCode(c),
          buyer: c.closing.buyer.fullName,
          currency: c.currency,
          amount: c.amount,
          dueDate: c.dueDate ? formatShortDate(c.dueDate) : '',
        })),
      },
      {
        sheetName: 'Pagos a asesores',
        columns: [
          { header: 'Fecha de pago', key: 'paidAt', width: 14 },
          { header: 'Asesor', key: 'agent', width: 26 },
          { header: 'Venta', key: 'sale', width: 34 },
          { header: 'Concepto', key: 'label', width: 14 },
          { header: 'Moneda', key: 'currency', width: 9 },
          { header: 'Monto', key: 'amount', width: 14 },
          { header: 'Cuenta de salida', key: 'account', width: 34 },
        ],
        rows: d.agentPayouts.items.map((p) => ({
          paidAt: formatShortDate(p.paidAt),
          agent: p.agent.fullName,
          sale: p.saleCode ?? p.propertyCode ?? '—',
          label: p.label,
          currency: p.currency,
          amount: p.amount,
          account: p.account?.label ?? 'Sin cuenta registrada',
        })),
      },
      {
        sheetName: 'Por cuenta',
        columns: [
          { header: 'Movimiento', key: 'kind', width: 14 },
          { header: 'Cuenta', key: 'label', width: 34 },
          { header: 'Moneda', key: 'currency', width: 9 },
          { header: 'Pagos', key: 'count', width: 9 },
          { header: 'Monto', key: 'amount', width: 14 },
        ],
        rows: [
          ...d.companyCollected.byAccount.map((t) => ({ kind: 'Ingreso', ...t })),
          ...d.agentPayouts.byAccount.map((t) => ({ kind: 'Salida', ...t })),
        ],
      },
    ],
  })
}
</script>

<template>
  <ReportSectionHeader
    title="Comisiones de ventas"
    :subtitle="`Comisión de la inmobiliaria en el mes de su cobro y pagos a asesores · ${periodLabel}`"
    help="Ingreso: comisión que cobra la inmobiliaria por cada venta, en el mes de su fecha de cobro. Pagado a asesores: cuotas y pagos con fecha de pago en el mes. Por cobrar: comisiones pendientes de las ventas cerradas en el mes. Haz clic en un mes con movimiento para ver cada cobro y pago con su cuenta. Soles y dólares por separado."
    icon="lucide:bar-chart-2"
    :exporting="isExporting"
    @export="exportExcel"
  />

  <div
    v-if="query.isError.value"
    class="rounded-xl border p-6 text-center space-y-3 mb-5 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-800"
  >
    <p class="text-sm text-error-500 dark:text-error-400">{{ getApiErrorMessage(query.error.value) }}</p>
    <BaseButton variant="outline" size="sm" @click="() => query.refetch()">Reintentar</BaseButton>
  </div>

  <template v-else>
    <!-- Totales del periodo por moneda: una línea compacta por moneda -->
    <div class="space-y-2 mb-4">
      <div v-if="currencyTabs.length > 1" class="flex flex-wrap items-center gap-2">
        <span class="text-sm text-gray-500 dark:text-gray-400">Ver montos en</span>
        <BaseTabs v-model="currencyView" :tabs="currencyTabs" variant="segmented" />
      </div>
      <BaseCard v-for="t in periodTotals" :key="t.currency" padding="sm" class="block">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div class="flex items-baseline gap-2">
            <span class="text-xs font-medium text-gray-500 dark:text-gray-400">Ingreso</span>
            <span class="text-lg font-bold tabular-nums text-brand-500 dark:text-brand-400">{{ formatCurrency(t.collected, t.currency) }}</span>
            <span class="text-xs text-gray-400 dark:text-gray-500">
              {{ t.collectedCount }} {{ t.collectedCount === 1 ? 'cobrada' : 'cobradas' }}
            </span>
          </div>
          <Badge variant="neutral">Asesores − {{ formatCurrency(t.payouts, t.currency) }}</Badge>
          <Badge variant="warning">Por cobrar {{ formatCurrency(t.pending, t.currency) }}</Badge>
          <span class="ml-auto inline-flex items-baseline gap-2">
            <span class="text-xs font-medium text-gray-500 dark:text-gray-400">Neto</span>
            <span
              class="text-lg font-bold tabular-nums"
              :class="t.net >= 0 ? 'text-brand-500 dark:text-brand-400' : 'text-error-500 dark:text-error-400'"
            >{{ formatCurrency(t.net, t.currency) }}</span>
          </span>
        </div>
      </BaseCard>
    </div>

    <div class="overflow-x-auto">
      <Table class="w-full border-collapse text-sm">
        <TableHeader>
          <TableRow class="border-b-2 border-gray-200 dark:border-gray-800">
            <TableCell is-header class="min-w-56 text-left py-3 px-4 font-semibold text-gray-500 dark:text-gray-400">Período</TableCell>
            <TableCell is-header class="text-right py-3 px-4 font-semibold text-brand-500 dark:text-brand-400">
              Ingreso
              <span class="block text-xs font-normal text-gray-400 dark:text-gray-500">(comisiones cobradas)</span>
            </TableCell>
            <TableCell is-header class="text-right py-3 px-4 font-semibold text-gray-500 dark:text-gray-400">
              Pagado
              <span class="block text-xs font-normal">a asesores</span>
            </TableCell>
            <TableCell is-header class="text-right py-3 px-4 font-semibold text-brand-500 dark:text-brand-400">
              Neto
              <span class="block text-xs font-normal">(inmobiliaria)</span>
            </TableCell>
            <TableCell is-header class="text-right py-3 px-4 font-semibold text-gray-500 dark:text-gray-400">
              Por cobrar
              <span class="block text-xs font-normal">ventas del mes</span>
            </TableCell>
            <TableCell is-header class="text-right py-3 px-4 font-semibold text-gray-500 dark:text-gray-400">
              Movimientos
              <span class="block text-xs font-normal">cobros / pagos</span>
            </TableCell>
          </TableRow>
        </TableHeader>
        <TableBodySkeleton v-if="query.isPending.value" :rows="6" :columns="6" />
        <TableBody v-else>
          <template v-for="period in periods" :key="period">
            <TableRow
              class="transition-opacity"
              :class="[
                canExpand(period) ? 'cursor-pointer hover:opacity-90' : '',
                expandedPeriod === period ? 'bg-brand-50 dark:bg-brand-500/12' : 'border-b border-gray-200 dark:border-gray-800',
              ]"
              @click="toggle(period)"
            >
              <TableCell class="py-3 px-4 font-medium text-gray-800 dark:text-white/90">
                <span class="inline-flex items-center gap-2">
                  <AppIcon
                    v-if="canExpand(period)"
                    :icon="expandedPeriod === period ? 'lucide:chevron-down' : 'lucide:chevron-right'"
                    :size="14"
                    color="var(--color-text-muted)"
                  />
                  <span v-else class="w-3.5 shrink-0" />
                  {{ periodName(period) }}
                </span>
              </TableCell>
              <TableCell v-for="col in AMOUNT_COLUMNS" :key="col.key" class="py-3 px-4 text-right whitespace-nowrap">
                <div
                  v-for="currency in rowCurrencies(period)"
                  :key="currency"
                  :class="amountClass(col.kind, periodRowTotals(period, currency)[col.key])"
                >
                  {{ amountText(col.kind, periodRowTotals(period, currency)[col.key], currency) }}
                </div>
              </TableCell>
              <TableCell class="py-3 px-4 text-right whitespace-nowrap text-gray-500 dark:text-gray-400">
                {{ rowCurrencies(period).reduce((s, c) => s + periodRowTotals(period, c).collectedCount, 0) }}
                /
                {{ rowCurrencies(period).reduce((s, c) => s + periodRowTotals(period, c).payoutCount, 0) }}
              </TableCell>
            </TableRow>

            <!-- Detalle del mes desplegado: por moneda, con su subtotal -->
            <template v-if="expandedPeriod === period">
              <template v-for="currency in rowCurrencies(period)" :key="`${period}-${currency}`">
                <TableRow
                  v-if="rowCurrencies(period).length > 1"
                  class="border-b border-gray-200 dark:border-gray-800 bg-gray-100/70 dark:bg-white/5"
                >
                  <TableCell class="py-2 px-4 pl-10 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    {{ currencyName(currency) }}
                  </TableCell>
                  <TableCell v-for="col in AMOUNT_COLUMNS" :key="col.key" class="py-2 px-4 text-right whitespace-nowrap text-sm">
                    <span :class="amountClass(col.kind, periodRowTotals(period, currency)[col.key])">
                      {{ amountText(col.kind, periodRowTotals(period, currency)[col.key], currency) }}
                    </span>
                  </TableCell>
                  <TableCell class="py-2 px-4" />
                </TableRow>

                <!-- Cobros de la inmobiliaria -->
                <TableRow
                  v-for="c in collectedIn(period, currency)"
                  :key="`in-${c.id}`"
                  class="cursor-pointer hover:opacity-90 transition-opacity border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800"
                  @click.stop="goToSale(c.closing.saleProcess?.id)"
                >
                  <TableCell class="py-2.5 px-4 pl-10">
                    <p class="font-medium text-sm text-brand-500 dark:text-brand-400">{{ saleCode(c) }}</p>
                    <p class="text-xs mt-0.5 text-gray-800 dark:text-white/90">
                      Comisión de la inmobiliaria · {{ c.closing.buyer.fullName }}
                    </p>
                    <p class="flex items-center gap-1 text-xs mt-0.5 text-gray-400 dark:text-gray-500">
                      <AppIcon icon="lucide:landmark" :size="12" class="shrink-0" />
                      {{ c.account?.label ?? 'Sin cuenta registrada' }}
                      <span v-if="c.paidAt"> · cobrada {{ formatShortDate(c.paidAt) }}</span>
                    </p>
                  </TableCell>
                  <TableCell class="py-2.5 px-4 text-right whitespace-nowrap text-sm" :class="amountClass('income', c.amount)">
                    {{ formatCurrency(c.amount, currency) }}
                  </TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">Cobro</TableCell>
                </TableRow>

                <!-- Pagos a asesores -->
                <TableRow
                  v-for="p in payoutsIn(period, currency)"
                  :key="`out-${p.id}`"
                  class="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800"
                >
                  <TableCell class="py-2.5 px-4 pl-10">
                    <p class="font-medium text-sm text-gray-800 dark:text-white/90">{{ p.agent.fullName }}</p>
                    <p class="text-xs mt-0.5 text-gray-500 dark:text-gray-400">
                      {{ p.label }} · {{ p.saleCode ?? p.propertyCode ?? '—' }}
                    </p>
                    <p class="flex items-center gap-1 text-xs mt-0.5 text-gray-400 dark:text-gray-500">
                      <AppIcon icon="lucide:landmark" :size="12" class="shrink-0" />
                      {{ p.account?.label ?? 'Sin cuenta registrada' }} · pagado {{ formatShortDate(p.paidAt) }}
                    </p>
                  </TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right whitespace-nowrap text-sm" :class="amountClass('deduction', p.amount)">
                    {{ amountText('deduction', p.amount, currency) }}
                  </TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">Pago</TableCell>
                </TableRow>

                <!-- Por cobrar de las ventas cerradas en el mes -->
                <TableRow
                  v-for="c in pendingIn(period, currency)"
                  :key="`pend-${c.id}`"
                  class="cursor-pointer hover:opacity-90 transition-opacity border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800"
                  @click.stop="goToSale(c.closing.saleProcess?.id)"
                >
                  <TableCell class="py-2.5 px-4 pl-10">
                    <p class="font-medium text-sm text-brand-500 dark:text-brand-400">{{ saleCode(c) }}</p>
                    <p class="text-xs mt-0.5 text-gray-800 dark:text-white/90">
                      Por cobrar · {{ c.closing.buyer.fullName }}
                    </p>
                    <p class="text-xs mt-0.5" :class="c.isOverdue ? 'text-error-500 dark:text-error-400' : 'text-gray-400 dark:text-gray-500'">
                      Cierre {{ formatShortDate(c.closing.closedAt) }}
                      <span v-if="c.dueDate"> · cobro estimado {{ formatShortDate(c.dueDate) }}</span>
                    </p>
                  </TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">—</TableCell>
                  <TableCell class="py-2.5 px-4 text-right whitespace-nowrap text-sm text-warning-600 dark:text-orange-400">
                    {{ formatCurrency(c.amount, currency) }}
                  </TableCell>
                  <TableCell class="py-2.5 px-4 text-right text-sm text-gray-400 dark:text-gray-500">Pendiente</TableCell>
                </TableRow>
              </template>
            </template>
          </template>
        </TableBody>
        <tfoot v-if="periods.length > 1">
          <TableRow class="border-t-2 border-gray-200 dark:border-gray-800">
            <TableCell class="py-3 px-4 font-semibold text-gray-800 dark:text-white/90">Total</TableCell>
            <TableCell v-for="col in AMOUNT_COLUMNS" :key="col.key" class="py-3 px-4 text-right whitespace-nowrap font-semibold">
              <div v-for="t in periodTotals" :key="t.currency" :class="amountClass(col.kind, t[col.key])">
                {{ amountText(col.kind, t[col.key], t.currency) }}
              </div>
            </TableCell>
            <TableCell class="py-3 px-4 text-right whitespace-nowrap font-semibold text-gray-500 dark:text-gray-400">
              {{ periodTotals.reduce((s, t) => s + t.collectedCount, 0) }} / {{ periodTotals.reduce((s, t) => s + t.payoutCount, 0) }}
            </TableCell>
          </TableRow>
        </tfoot>
      </Table>
      <p v-if="!periods.length && !query.isPending.value" class="py-8 text-center text-sm text-gray-400 dark:text-gray-500">
        No hay datos para el período seleccionado.
      </p>
    </div>

    <!-- Cuentas de la empresa del periodo -->
    <div class="mt-5 grid gap-4 lg:grid-cols-2">
      <BaseCard class="block">
        <p class="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
          <AppIcon icon="lucide:arrow-down-left" :size="16" class="text-success-500" />Ingresos por cuenta
        </p>
        <CompanyAccountTotalsList :totals="incomeByAccount" count-label="cobros" empty-text="Sin cobros en el periodo." />
      </BaseCard>
      <BaseCard class="block">
        <p class="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
          <AppIcon icon="lucide:arrow-up-right" :size="16" class="text-error-500" />Pagos a asesores por cuenta
        </p>
        <CompanyAccountTotalsList :totals="payoutsByAccount" count-label="pagos" empty-text="Sin pagos en el periodo." />
      </BaseCard>
    </div>
  </template>
</template>
