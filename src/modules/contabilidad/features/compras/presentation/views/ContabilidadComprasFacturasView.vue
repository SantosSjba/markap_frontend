<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import { formatMoney, isForeignCurrency } from '../../../../domain/currency'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import {
  IDENTITY_DOC_TYPE_SHORT,
  balanceKind,
  displayBalance,
  documentTypeLabel,
  formatDocDate,
  isCancelled,
  isOverdue,
  periodLabel,
  sumBy,
} from '../../../../domain/document-rules'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import ContabilidadSettlementFormModal, {
  type SettlementSubmit,
} from '../../../../presentation/components/ContabilidadSettlementFormModal.vue'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import {
  PURCHASE_DOCUMENT_TYPE_FILTER_OPTIONS,
  PURCHASE_STATUS_FILTER_OPTIONS,
  PURCHASE_STATUS_LABELS,
  purchaseStatusVariant,
  type CancelDocumentBody,
  type ContabilidadPurchaseInvoiceDTO,
} from '../../domain/purchases.types'
import {
  useContabilidadCancelPurchaseInvoice,
  useContabilidadCreatePurchasePayment,
  useContabilidadPurchaseInvoices,
  useContabilidadPurchasePayments,
} from '../composables/useContabilidadPurchases'
import { pendingDetraccion, purchaseSettlementOption } from '../../domain/purchase-rules'
import { countLabel } from '../../../../domain/plural'
/**
 * Comprobantes de compra del periodo: KPIs por pagar, vencido, detracciones pendientes y
 * pagado del periodo; filtros por estado y tipo (tabla 10), paginación, exportación y acciones.
 */

const route = useRoute()
const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const today = toCalendarDateString()
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const statusFilter = ref('')
const typeFilter = ref('')
const overdueOnly = ref(false)
const supplierId = computed(() => (typeof route.query.supplierId === 'string' ? route.query.supplierId : undefined))

const listParams = computed(() => ({
  periodId: supplierId.value ? undefined : activePeriod.value?.id,
  supplierId: supplierId.value,
  documentType: typeFilter.value || undefined,
}))
const { data, isFetching, isError, error, refetch } = useContabilidadPurchaseInvoices(listParams)
const all = computed(() => data.value?.invoices ?? [])
const statusLabels = computed<Record<string, string>>(() => ({ ...PURCHASE_STATUS_LABELS, ...(data.value?.statusLabels ?? {}), CANCELLED: 'Anulado' }))

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return all.value.filter((r) => {
    if (statusFilter.value && r.status !== statusFilter.value) return false
    if (overdueOnly.value && !isOverdue(r, today)) return false
    if (!q) return true
    return `${r.fullNumber} ${r.supplierName} ${r.supplierRuc}`.toLowerCase().includes(q)
  })
})
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(filtered, () => [
  search.value,
  statusFilter.value,
  typeFilter.value,
  overdueOnly.value,
])

const live = computed(() => all.value.filter((r) => !isCancelled(r.status)))
const payable = computed(() => sumBy(live.value, (r) => Math.max(0, Number(r.payableToSupplierAmount ?? r.balanceAmount))))
const withBalance = computed(() => live.value.filter((r) => balanceKind(r.status, r.balanceAmount) === 'open').length)
const overdueRows = computed(() => live.value.filter((r) => isOverdue(r, today)))
const overdue = computed(() => sumBy(overdueRows.value, (r) => Number(r.balanceAmount)))
const detraccionRows = computed(() => live.value.filter((r) => pendingDetraccion(r) > 0))
const detracciones = computed(() => sumBy(detraccionRows.value, pendingDetraccion))
const paymentParams = computed(() => ({ periodId: activePeriod.value?.id, status: 'ACTIVE' }))
const { data: paymentsData, isPending: loadingPayments } = useContabilidadPurchasePayments(paymentParams)
const paid = computed(() => sumBy(paymentsData.value?.payments ?? [], (p) => Number(p.amount)))

const activeFilterCount = computed(() => (statusFilter.value ? 1 : 0) + (typeFilter.value ? 1 : 0) + (overdueOnly.value ? 1 : 0))
function clearFilters() {
  statusFilter.value = ''
  typeFilter.value = ''
  overdueOnly.value = false
}
function clearSupplier() {
  const { supplierId: _s, ...rest } = route.query
  void _s
  void router.replace({ query: rest })
}

const columns = [
  { key: 'fullNumber', label: 'Comprobante', help: 'Tipo (tabla 10), serie y número del proveedor. Debajo, el estado de pago.' },
  {
    key: 'issueDate',
    label: 'Emisión',
    sortable: true,
    sortAccessor: (r: unknown) => (r as ContabilidadPurchaseInvoiceDTO).issueDate,
    help: 'Fecha de emisión. Si se registró en un periodo posterior, debajo figura la fecha de registro.',
  },
  { key: 'supplierName', label: 'Proveedor' },
  { key: 'totalAmount', label: 'Total', align: 'right' as const },
  {
    key: 'payable',
    label: 'Por pagar',
    align: 'right' as const,
    help: 'Lo que aún se puede pagar al proveedor: saldo menos la detracción pendiente de depositar. Negativo = pagado de más. Anulados: «—».',
  },
  { key: 'detraccion', label: 'Detracción', align: 'right' as const, help: 'Detracción vinculada (se registra en Tributos) y si ya se depositó en el Banco de la Nación.' },
  { key: 'actions', label: '', align: 'right' as const },
]

const goDetail = (id: string, tab?: string) =>
  router.push({ name: 'contabilidad-compras-comprobante-detalle', params: { id }, query: tab ? { tab } : {} })

const payOpen = ref(false)
const payInvoiceId = ref<string | null>(null)
const createPayment = useContabilidadCreatePurchasePayment()
const settlementOptions = computed(() =>
  live.value.filter((r) => Number(r.payableToSupplierAmount ?? r.balanceAmount) > 0.004).map(purchaseSettlementOption),
)
async function onPay(v: SettlementSubmit) {
  try {
    await createPayment.mutateAsync({
      invoiceId: v.invoiceId,
      periodId: v.periodId,
      amount: v.amount,
      exchangeRate: v.exchangeRate,
      paymentDate: v.date,
      description: v.description,
      sourceType: v.sourceType,
      cashBoxId: v.cashBoxId,
      bankAccountId: v.bankAccountId,
    })
    payOpen.value = false
  } catch {
    void 0
  }
}

const cancelTarget = ref<ContabilidadPurchaseInvoiceDTO | null>(null)
const cancelOpen = ref(false)
const cancelInvoice = useContabilidadCancelPurchaseInvoice()
async function onCancel(body: CancelDocumentBody) {
  if (!cancelTarget.value) return
  try {
    await cancelInvoice.mutateAsync({ id: cancelTarget.value.id, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}

function actionsFor(r: ContabilidadPurchaseInvoiceDTO): ActionItem[] {
  const items: ActionItem[] = [{ label: 'Ver detalle', icon: 'lucide:eye', onClick: () => void goDetail(r.id) }]
  if (r.journalEntryId) items.push({ label: 'Ver asiento', icon: 'lucide:book-open', onClick: () => void goDetail(r.id, 'asiento') })
  if (!canWrite.value || isCancelled(r.status)) return items
  if (Number(r.payableToSupplierAmount ?? r.balanceAmount) > 0.004) {
    items.push({
      label: 'Registrar pago',
      icon: 'lucide:banknote',
      separator: true,
      onClick: () => {
        payInvoiceId.value = r.id
        payOpen.value = true
      },
    })
  }
  items.push({ label: 'Notas de crédito o débito', icon: 'lucide:file-diff', onClick: () => void goDetail(r.id, 'notas') })
  if (r.status === 'PENDING') {
    items.push({
      label: 'Anular',
      icon: 'lucide:circle-x',
      danger: true,
      separator: true,
      onClick: () => {
        cancelTarget.value = r
        cancelOpen.value = true
      },
    })
  }
  return items
}

const asRow = (r: unknown) => r as ContabilidadPurchaseInvoiceDTO
function totalText(r: ContabilidadPurchaseInvoiceDTO) {
  return isForeignCurrency(r.currencyCode) && r.foreignTotalAmount ? formatMoney(r.foreignTotalAmount, r.currencyCode) : formatMoney(r.totalAmount, 'PEN')
}
function payableText(r: ContabilidadPurchaseInvoiceDTO) {
  const v = displayBalance(r.status, r.payableToSupplierAmount ?? r.balanceAmount)
  return v === null ? '—' : formatMoney(v, 'PEN')
}

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `contabilidad_compras_${activePeriod.value ? `${activePeriod.value.year}-${String(activePeriod.value.month).padStart(2, '0')}` : today}`,
    sheetName: 'Compras',
    columns: [
      { header: 'Tipo', key: 'type', width: 24 },
      { header: 'Comprobante', key: 'number', width: 18 },
      { header: 'Emisión', key: 'issueDate', width: 12 },
      { header: 'Registro', key: 'accountingDate', width: 12 },
      { header: 'Vencimiento', key: 'dueDate', width: 12 },
      { header: 'Doc. proveedor', key: 'docType', width: 10 },
      { header: 'N.° documento', key: 'docNumber', width: 14 },
      { header: 'Proveedor', key: 'supplier', width: 36 },
      { header: 'Moneda', key: 'currency', width: 8 },
      { header: 'TC', key: 'rate', width: 8 },
      { header: 'Base (S/)', key: 'base', width: 12 },
      { header: 'IGV (S/)', key: 'igv', width: 12 },
      { header: 'IPM (S/)', key: 'ipm', width: 12 },
      { header: 'Crédito fiscal', key: 'credit', width: 10 },
      { header: 'Total (S/)', key: 'total', width: 12 },
      { header: 'Detracción (S/)', key: 'detraccion', width: 12 },
      { header: 'Retención (S/)', key: 'retention', width: 12 },
      { header: 'Saldo (S/)', key: 'balance', width: 12 },
      { header: 'Por pagar (S/)', key: 'payable', width: 12 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    rows: filtered.value.map((r) => ({
      type: documentTypeLabel(r.documentType, data.value?.documentTypeLabels),
      number: r.fullNumber,
      issueDate: formatDocDate(r.issueDate),
      accountingDate: formatDocDate(r.accountingDate ?? r.issueDate),
      dueDate: r.dueDate ? formatDocDate(r.dueDate) : '',
      docType: IDENTITY_DOC_TYPE_SHORT[r.supplierDocType] ?? r.supplierDocType,
      docNumber: r.supplierRuc,
      supplier: r.supplierName,
      currency: r.currencyCode,
      rate: r.exchangeRate ? Number(r.exchangeRate) : null,
      base: Number(r.taxableBase),
      igv: Number(r.igvPartAmount ?? r.igvAmount),
      ipm: Number(r.ipmAmount ?? 0),
      credit: r.hasIgvCredit ? 'Sí' : 'No',
      total: Number(r.totalAmount),
      detraccion: Number(r.detraccionAmount),
      retention: Number(r.retentionAmount ?? 0),
      balance: displayBalance(r.status, r.balanceAmount),
      payable: displayBalance(r.status, r.payableToSupplierAmount ?? r.balanceAmount),
      status: statusLabels.value[r.status] ?? r.status,
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Comprobantes de compra"
      :subtitle="`Compras y gastos registrados en ${periodName}, con su asiento, pagos y detracciones.`"
      help="Se registran con la serie y número del proveedor. Boletas, tickets y recibos por honorarios no dan crédito fiscal (el IGV va al costo). Un comprobante puede anotarse hasta 12 periodos después de su emisión."
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton
            v-if="canWrite"
            variant="primary"
            icon="lucide:plus"
            class="flex-1 justify-center sm:flex-none"
            :disabled="!activePeriod"
            @click="router.push({ name: 'contabilidad-compras-comprobante-nuevo' })"
          >
            Registrar compra
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Por pagar" help="Saldo que aún se puede pagar a los proveedores (sin la detracción pendiente de depositar), de los comprobantes vigentes del listado." :value="formatMoney(payable, 'PEN')" :subtitle="`${withBalance} con saldo`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Vencido" help="Saldo de los comprobantes cuya fecha de vencimiento ya pasó." :value="formatMoney(overdue, 'PEN')" :subtitle="countLabel(overdueRows.length, 'vencido', 'vencidos')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:alarm-clock" :size="20" :class="overdueRows.length ? 'text-error-500' : ''" /></template>
      </StatsCard>
      <StatsCard compact title="Detracciones pendientes" help="Detracciones vinculadas que aún no se depositan en la cuenta del proveedor en el Banco de la Nación. Se pagan desde Tributos." :value="formatMoney(detracciones, 'PEN')" :subtitle="countLabel(detraccionRows.length, 'comprobante', 'comprobantes')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:percent" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Pagado del periodo" help="Pagos vigentes a proveedores registrados en el periodo, en soles aplicados a los comprobantes." :value="formatMoney(paid, 'PEN')" :subtitle="periodName" :loading="loadingPayments">
        <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
      </StatsCard>
    </div>

    <div
      v-if="supplierId"
      class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 dark:border-gray-800 dark:bg-white/3 dark:text-gray-300"
    >
      <AppIcon icon="lucide:truck" :size="16" />
      <span>Comprobantes de <strong>{{ all[0]?.supplierName ?? 'un proveedor' }}</strong> (todos los periodos)</span>
      <BaseButton variant="ghost" size="sm" class="ml-auto" @click="clearSupplier">Quitar filtro</BaseButton>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="pageRows" :loading="isFetching && !data" empty-text="No hay compras con estos filtros." row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por número, proveedor o RUC…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.contabilidad.compras.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
                <FormSelect :model-value="typeFilter" label="Tipo de comprobante" :options="PURCHASE_DOCUMENT_TYPE_FILTER_OPTIONS" @update:model-value="typeFilter = ($event as string | null) ?? ''" />
                <FormSelect :model-value="statusFilter" label="Estado" :options="PURCHASE_STATUS_FILTER_OPTIONS" @update:model-value="statusFilter = ($event as string | null) ?? ''" />
                <FormCheckbox v-model="overdueOnly" label="Solo vencidos" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="flex flex-col items-start gap-1 text-left" @click="goDetail(asRow(row).id)">
                <span class="font-mono text-sm font-medium whitespace-nowrap text-gray-800 hover:text-brand-500 dark:text-white/90">{{ asRow(row).fullNumber }}</span>
                <span class="text-xs text-gray-500">{{ documentTypeLabel(asRow(row).documentType) }}</span>
                <Badge :variant="purchaseStatusVariant(asRow(row).status)">{{ statusLabels[asRow(row).status] ?? asRow(row).status }}</Badge>
              </button>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">
              {{ formatDocDate(asRow(row).issueDate) }}
              <span v-if="asRow(row).accountingDate && asRow(row).accountingDate.slice(0, 7) !== asRow(row).issueDate.slice(0, 7)" class="block text-xs text-gray-500">
                Registro {{ formatDocDate(asRow(row).accountingDate) }}
              </span>
              <span v-if="isOverdue(asRow(row), today)" class="block text-xs text-error-500">Vencido {{ formatDocDate(asRow(row).dueDate) }}</span>
            </td>
            <td class="px-4 py-3 text-sm">
              <div class="text-gray-800 dark:text-white/90">{{ asRow(row).supplierName }}</div>
              <div class="text-xs whitespace-nowrap text-gray-500">
                {{ IDENTITY_DOC_TYPE_SHORT[asRow(row).supplierDocType] ?? 'Doc.' }} <span class="font-mono">{{ asRow(row).supplierRuc }}</span>
              </div>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              {{ totalText(asRow(row)) }}
              <span v-if="!asRow(row).hasIgvCredit && Number(asRow(row).igvAmount) > 0" class="block text-xs text-gray-500">sin crédito fiscal</span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm font-medium tabular-nums" :class="balanceKind(asRow(row).status, asRow(row).balanceAmount) === 'advance' ? 'text-blue-light-600' : ''">
              {{ payableText(asRow(row)) }}
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              <template v-if="Number(asRow(row).detraccionAmount) > 0">
                {{ formatMoney(asRow(row).detraccionAmount, 'PEN') }}
                <span class="block text-xs" :class="pendingDetraccion(asRow(row)) > 0 ? 'text-warning-600' : 'text-success-600'">
                  {{ pendingDetraccion(asRow(row)) > 0 ? 'por depositar' : 'depositada' }}
                </span>
              </template>
              <span v-else class="text-gray-400">—</span>
            </td>
            <td class="px-4 py-3 text-right"><ActionsDropdown :items="actionsFor(asRow(row))" /></td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ContabilidadSettlementFormModal
      v-model:open="payOpen"
      kind="PAYMENT"
      :invoices="settlementOptions"
      :preset-invoice-id="payInvoiceId"
      :saving="createPayment.isPending.value"
      @submit="onPay"
    />
    <ContabilidadCancelDocumentModal
      v-model:open="cancelOpen"
      title="Anular comprobante de compra"
      :document-label="cancelTarget ? `${cancelTarget.fullNumber} · ${cancelTarget.supplierName}` : ''"
      consequence="Se revierte el asiento de compra y el comprobante queda «Anulado» sin saldo. Solo es posible sin pagos vigentes."
      :loading="cancelInvoice.isPending.value"
      @confirm="onCancel"
    />
  </div>
</template>
