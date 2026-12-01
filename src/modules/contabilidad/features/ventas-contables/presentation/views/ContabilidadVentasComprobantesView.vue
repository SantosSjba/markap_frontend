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
import { SALES_CPE_STATUS_LABELS, SALES_DOCUMENT_TYPE, SALES_STATUS_FILTER_OPTIONS, SALES_STATUS_LABELS, salesCpeStatusVariant, salesStatusVariant, type ContabilidadSalesInvoiceDTO } from '../../domain/sales.types'
import { type CancelDocumentBody } from '../../../../domain/document.types'
import { collectionsOfDocumentType } from '../../domain/sales-rules'
import {
  useContabilidadCancelSalesInvoice,
  useContabilidadCreateSalesCollection,
  useContabilidadSalesCollections,
  useContabilidadSalesInvoices,
} from '../composables/useContabilidadSales'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import ContabilidadSettlementFormModal, { type SettlementSubmit } from '../../../../presentation/components/ContabilidadSettlementFormModal.vue'
/**
 * Facturas o boletas de venta del periodo activo (según la ruta): KPIs por cobrar, vencido y
 * cobrado del periodo; búsqueda, filtros, paginación, exportación y acciones por fila.
 */

const route = useRoute()
const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()

const documentType = computed(() => (route.meta.documentType as string) || SALES_DOCUMENT_TYPE.FACTURA)
const isBoleta = computed(() => documentType.value === SALES_DOCUMENT_TYPE.BOLETA)
const plural = computed(() => (isBoleta.value ? 'boletas' : 'facturas'))
const today = toCalendarDateString()

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const statusFilter = ref('')
const overdueOnly = ref(false)

const customerId = computed(() => (typeof route.query.customerId === 'string' ? route.query.customerId : undefined))
const listParams = computed(() => ({
  periodId: customerId.value ? undefined : activePeriod.value?.id,
  documentType: documentType.value,
  customerId: customerId.value,
}))
function clearCustomer() {
  const { customerId: _c, ...rest } = route.query
  void _c
  void router.replace({ query: rest })
}
const { data, isFetching, isError, error, refetch } = useContabilidadSalesInvoices(listParams)
const all = computed(() => data.value?.invoices ?? [])
const statusLabels = computed<Record<string, string>>(() => ({ ...SALES_STATUS_LABELS, ...(data.value?.statusLabels ?? {}), CANCELLED: 'Anulado' }))

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return all.value.filter((r) => {
    if (statusFilter.value && r.status !== statusFilter.value) return false
    if (overdueOnly.value && !isOverdue(r, today)) return false
    if (!q) return true
    return `${r.fullNumber} ${r.customerName} ${r.customerRuc}`.toLowerCase().includes(q)
  })
})
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(filtered, () => [
  search.value,
  statusFilter.value,
  overdueOnly.value,
  documentType.value,
])

// KPIs
const live = computed(() => all.value.filter((r) => !isCancelled(r.status)))
const receivable = computed(() => sumBy(live.value, (r) => Math.max(0, Number(r.balanceAmount))))
const withBalance = computed(() => live.value.filter((r) => balanceKind(r.status, r.balanceAmount) === 'open').length)
const overdueRows = computed(() => live.value.filter((r) => isOverdue(r, today)))
const overdue = computed(() => sumBy(overdueRows.value, (r) => Number(r.balanceAmount)))
const issuedTotal = computed(() => sumBy(live.value, (r) => Number(r.totalAmount)))
const collectionParams = computed(() => ({ periodId: activePeriod.value?.id, status: 'ACTIVE' }))
const { data: collectionsData, isPending: loadingCollections } = useContabilidadSalesCollections(collectionParams)
/** Solo cobros del tipo de la pestaña (boletas o facturas), no de todos los comprobantes. */
const collected = computed(() =>
  sumBy(
    collectionsOfDocumentType(collectionsData.value?.collections ?? [], documentType.value, new Set(all.value.map((r) => r.id))),
    (c) => Number(c.amount),
  ),
)
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))

const activeFilterCount = computed(() => (statusFilter.value ? 1 : 0) + (overdueOnly.value ? 1 : 0))
function clearFilters() {
  statusFilter.value = ''
  overdueOnly.value = false
}

const columns = computed(() => [
  { key: 'fullNumber', label: 'Comprobante', help: 'Serie y correlativo. Debajo, el estado de cobro.' },
  { key: 'issueDate', label: 'Emisión', sortable: true, sortAccessor: (r: unknown) => (r as ContabilidadSalesInvoiceDTO).issueDate },
  { key: 'customerName', label: 'Cliente' },
  { key: 'totalAmount', label: 'Total', align: 'right' as const, help: 'Base + IGV + IPM en la moneda del comprobante.' },
  {
    key: 'balanceAmount',
    label: 'Saldo',
    align: 'right' as const,
    help: 'Total + notas de débito + percepción − notas de crédito − cobros − retención − detracción. Negativo = anticipo del cliente. Anulados: «—».',
  },
  { key: 'electronicStatus', label: 'SUNAT', help: 'Estado del comprobante electrónico. «Simulado» no tiene validez ante SUNAT.' },
  { key: 'actions', label: '', align: 'right' as const },
])

const goDetail = (id: string, tab?: string) =>
  router.push({
    name: 'contabilidad-ventas-comprobante-detalle',
    params: { id },
    query: { ...(tab ? { tab } : {}), ...(isBoleta.value ? { tipo: SALES_DOCUMENT_TYPE.BOLETA } : {}) },
  })
const goNew = () =>
  router.push({ name: isBoleta.value ? 'contabilidad-ventas-boleta-nueva' : 'contabilidad-ventas-factura-nueva' })

// Cobro y anulación desde la fila
const collectOpen = ref(false)
const collectInvoiceId = ref<string | null>(null)
const createCollection = useContabilidadCreateSalesCollection()
const settlementOptions = computed(() =>
  live.value
    .filter((r) => balanceKind(r.status, r.balanceAmount) === 'open')
    .map((r) => ({
      id: r.id,
      fullNumber: r.fullNumber,
      partyName: r.customerName,
      currencyCode: r.currencyCode,
      exchangeRate: r.exchangeRate,
      openBalancePen: r.balanceAmount,
    })),
)
function openCollect(row: ContabilidadSalesInvoiceDTO) {
  collectInvoiceId.value = row.id
  collectOpen.value = true
}
async function onCollect(v: SettlementSubmit) {
  try {
    await createCollection.mutateAsync({
      invoiceId: v.invoiceId,
      periodId: v.periodId,
      amount: v.amount,
      exchangeRate: v.exchangeRate,
      collectionDate: v.date,
      description: v.description,
      sourceType: v.sourceType,
      cashBoxId: v.cashBoxId,
      bankAccountId: v.bankAccountId,
    })
    collectOpen.value = false
  } catch {
    void 0
  }
}

const cancelTarget = ref<ContabilidadSalesInvoiceDTO | null>(null)
const cancelOpen = ref(false)
const cancelInvoice = useContabilidadCancelSalesInvoice()
function openCancel(row: ContabilidadSalesInvoiceDTO) {
  cancelTarget.value = row
  cancelOpen.value = true
}
async function onCancel(body: CancelDocumentBody) {
  if (!cancelTarget.value) return
  try {
    await cancelInvoice.mutateAsync({ id: cancelTarget.value.id, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}

function actionsFor(r: ContabilidadSalesInvoiceDTO): ActionItem[] {
  const items: ActionItem[] = [{ label: 'Ver detalle', icon: 'lucide:eye', onClick: () => void goDetail(r.id) }]
  if (r.journalEntryId) items.push({ label: 'Ver asiento', icon: 'lucide:book-open', onClick: () => void goDetail(r.id, 'asiento') })
  if (!canWrite.value || isCancelled(r.status)) return items
  if (balanceKind(r.status, r.balanceAmount) === 'open') {
    items.push({ label: 'Registrar cobro', icon: 'lucide:hand-coins', separator: true, onClick: () => openCollect(r) })
  }
  items.push(
    { label: 'Nota de crédito', icon: 'lucide:file-minus', onClick: () => void goDetail(r.id, 'notas') },
    { label: 'Nota de débito', icon: 'lucide:file-plus', onClick: () => void goDetail(r.id, 'notas') },
    { label: 'Comprobante electrónico', icon: 'lucide:send', onClick: () => void goDetail(r.id, 'cpe') },
  )
  if (r.status === 'PENDING') items.push({ label: 'Anular', icon: 'lucide:circle-x', danger: true, separator: true, onClick: () => openCancel(r) })
  return items
}

const asRow = (r: unknown) => r as ContabilidadSalesInvoiceDTO
const money = (r: ContabilidadSalesInvoiceDTO, field: 'totalAmount' | 'balanceAmount') => {
  if (field === 'balanceAmount') {
    const v = displayBalance(r.status, r.balanceAmount)
    if (v === null) return '—'
    if (isForeignCurrency(r.currencyCode) && r.foreignBalanceAmount) return formatMoney(r.foreignBalanceAmount, r.currencyCode)
    return formatMoney(v, 'PEN')
  }
  return isForeignCurrency(r.currencyCode) && r.foreignTotalAmount
    ? formatMoney(r.foreignTotalAmount, r.currencyCode)
    : formatMoney(r.totalAmount, 'PEN')
}

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `contabilidad_${plural.value}_${activePeriod.value ? `${activePeriod.value.year}-${String(activePeriod.value.month).padStart(2, '0')}` : today}`,
    sheetName: isBoleta.value ? 'Boletas' : 'Facturas',
    columns: [
      { header: 'Tipo', key: 'type', width: 18 },
      { header: 'Comprobante', key: 'number', width: 18 },
      { header: 'Emisión', key: 'issueDate', width: 12 },
      { header: 'Vencimiento', key: 'dueDate', width: 12 },
      { header: 'Doc. cliente', key: 'docType', width: 10 },
      { header: 'N.° documento', key: 'docNumber', width: 14 },
      { header: 'Cliente', key: 'customer', width: 36 },
      { header: 'Moneda', key: 'currency', width: 8 },
      { header: 'TC', key: 'rate', width: 8 },
      { header: 'Base (S/)', key: 'base', width: 14 },
      { header: 'IGV (S/)', key: 'igv', width: 12 },
      { header: 'IPM (S/)', key: 'ipm', width: 12 },
      { header: 'Total (S/)', key: 'total', width: 14 },
      { header: 'Saldo (S/)', key: 'balance', width: 14 },
      { header: 'Estado', key: 'status', width: 12 },
      { header: 'SUNAT', key: 'cpe', width: 14 },
    ],
    rows: filtered.value.map((r) => ({
      type: documentTypeLabel(r.documentType, data.value?.documentTypeLabels),
      number: r.fullNumber,
      issueDate: formatDocDate(r.issueDate),
      dueDate: r.dueDate ? formatDocDate(r.dueDate) : '',
      docType: IDENTITY_DOC_TYPE_SHORT[r.customerDocType] ?? r.customerDocType,
      docNumber: r.customerRuc,
      customer: r.customerName,
      currency: r.currencyCode,
      rate: r.exchangeRate ? Number(r.exchangeRate) : null,
      base: Number(r.taxableBase),
      igv: Number(r.igvPartAmount ?? r.igvAmount),
      ipm: Number(r.ipmAmount ?? 0),
      total: Number(r.totalAmount),
      balance: displayBalance(r.status, r.balanceAmount),
      status: statusLabels.value[r.status] ?? r.status,
      cpe: SALES_CPE_STATUS_LABELS[r.electronicStatus] ?? r.electronicStatus,
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      :title="isBoleta ? 'Boletas de venta' : 'Facturas de venta'"
      :subtitle="`Comprobantes de ${periodName} con su asiento automático, cobros y estado ante SUNAT.`"
      :help="isBoleta ? 'Boletas (tabla 10, código 03): a DNI, carné, pasaporte, RUC o «Clientes varios» por debajo de S/ 700. Al registrarlas se genera el asiento de venta.' : 'Facturas (tabla 10, código 01): solo a clientes con RUC. Al registrarlas se genera el asiento de venta (cuentas por cobrar, IGV/IPM e ingreso).'"
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" class="flex-1 justify-center sm:flex-none" :disabled="!activePeriod" @click="goNew">
            {{ isBoleta ? 'Nueva boleta' : 'Nueva factura' }}
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Por cobrar" help="Suma de saldos pendientes de los comprobantes vigentes del periodo (sin anulados ni anticipos)." :value="formatMoney(receivable, 'PEN')" :subtitle="`${withBalance} con saldo`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Vencido" help="Saldo de los comprobantes cuya fecha de vencimiento ya pasó." :value="formatMoney(overdue, 'PEN')" :subtitle="`${overdueRows.length} ${overdueRows.length === 1 ? 'vencido' : 'vencidos'}`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:alarm-clock" :size="20" :class="overdueRows.length ? 'text-error-500' : ''" /></template>
      </StatsCard>
      <StatsCard compact title="Cobrado" :help="`Cobros vigentes de ${plural} registrados en ${periodName}, en soles aplicados a los comprobantes.`" :value="formatMoney(collected, 'PEN')" :subtitle="periodName" :loading="loadingCollections">
        <template #icon><AppIcon icon="lucide:hand-coins" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Emitido" help="Total (con IGV) de los comprobantes vigentes del periodo." :value="formatMoney(issuedTotal, 'PEN')" :subtitle="`${live.length} ${live.length === 1 ? plural.slice(0, -1) : plural}`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
      </StatsCard>
    </div>

    <div
      v-if="customerId"
      class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 dark:border-gray-800 dark:bg-white/3 dark:text-gray-300"
    >
      <AppIcon icon="lucide:user" :size="16" />
      <span>Comprobantes de <strong>{{ all[0]?.customerName ?? 'un cliente' }}</strong> (todos los periodos)</span>
      <BaseButton variant="ghost" size="sm" class="ml-auto" @click="clearCustomer">Quitar filtro</BaseButton>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable
          :columns="columns"
          :data="pageRows"
          :loading="isFetching && !data"
          :empty-text="activePeriod ? `No hay ${plural} con estos filtros en ${periodName}.` : 'Seleccione un periodo en la barra de contexto.'"
          row-key="id"
        >
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por número, cliente o documento…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.contabilidad.ventas.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <FormSelect
                  :model-value="statusFilter"
                  label="Estado"
                  :options="SALES_STATUS_FILTER_OPTIONS"
                  @update:model-value="statusFilter = ($event as string | null) ?? ''"
                />
                <FormCheckbox v-model="overdueOnly" label="Solo vencidos" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="flex flex-col items-start gap-1 text-left" @click="goDetail(asRow(row).id)">
                <span class="font-mono text-sm font-medium whitespace-nowrap text-gray-800 hover:text-brand-500 dark:text-white/90">{{ asRow(row).fullNumber }}</span>
                <Badge :variant="salesStatusVariant(asRow(row).status)">{{ statusLabels[asRow(row).status] ?? asRow(row).status }}</Badge>
              </button>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">
              {{ formatDocDate(asRow(row).issueDate) }}
              <span v-if="isOverdue(asRow(row), today)" class="block text-xs text-error-500">Vencido {{ formatDocDate(asRow(row).dueDate) }}</span>
            </td>
            <td class="px-4 py-3 text-sm">
              <div class="text-gray-800 dark:text-white/90">{{ asRow(row).customerName }}</div>
              <div class="text-xs whitespace-nowrap text-gray-500">
                {{ IDENTITY_DOC_TYPE_SHORT[asRow(row).customerDocType] ?? 'Doc.' }} <span class="font-mono">{{ asRow(row).customerRuc }}</span>
              </div>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">{{ money(asRow(row), 'totalAmount') }}</td>
            <td
              class="whitespace-nowrap px-4 py-3 text-right text-sm font-medium tabular-nums"
              :class="balanceKind(asRow(row).status, asRow(row).balanceAmount) === 'advance' ? 'text-blue-light-600' : ''"
            >
              {{ money(asRow(row), 'balanceAmount') }}
              <span v-if="balanceKind(asRow(row).status, asRow(row).balanceAmount) === 'advance'" class="block text-xs font-normal">anticipo</span>
            </td>
            <td class="px-4 py-3">
              <Badge :variant="salesCpeStatusVariant(asRow(row).electronicStatus)">
                {{ SALES_CPE_STATUS_LABELS[asRow(row).electronicStatus] ?? asRow(row).electronicStatus }}
              </Badge>
            </td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown :items="actionsFor(asRow(row))" />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ContabilidadSettlementFormModal
      v-model:open="collectOpen"
      kind="COLLECTION"
      :invoices="settlementOptions"
      :preset-invoice-id="collectInvoiceId"
      :saving="createCollection.isPending.value"
      @submit="onCollect"
    />
    <ContabilidadCancelDocumentModal
      v-model:open="cancelOpen"
      :title="isBoleta ? 'Anular boleta' : 'Anular factura'"
      :document-label="cancelTarget ? `${cancelTarget.fullNumber} · ${cancelTarget.customerName}` : ''"
      consequence="Se revierte el asiento de venta y el comprobante queda «Anulado» sin saldo. Solo es posible sin cobros. Si ya fue aceptado por SUNAT, después de 7 días corresponde una nota de crédito."
      :loading="cancelInvoice.isPending.value"
      @confirm="onCancel"
    />
  </div>
</template>
