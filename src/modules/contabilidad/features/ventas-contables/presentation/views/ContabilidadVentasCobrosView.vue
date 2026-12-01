<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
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
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { balanceKind, documentStatusVariant, formatDocDate, isCancelled, periodLabel, sumBy } from '../../../../domain/document-rules'
import { type ContabilidadSalesCollectionDTO } from '../../domain/sales.types'
import { ACTIVE_STATUS_FILTER_OPTIONS, DOCUMENT_ACTIVE_STATUS_LABELS, type CancelDocumentBody } from '../../../../domain/document.types'
import {
  useContabilidadCancelSalesCollection,
  useContabilidadCreateSalesCollection,
  useContabilidadSalesCollections,
  useContabilidadSalesInvoices,
} from '../composables/useContabilidadSales'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import ContabilidadSettlementFormModal, { type SettlementSubmit } from '../../../../presentation/components/ContabilidadSettlementFormModal.vue'
import { countLabel } from '../../../../domain/plural'
/** Cobros a clientes del periodo: caja o banco, moneda de la cuenta y diferencia de cambio. */

const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const statusFilter = ref('')
const sourceFilter = ref('')

const params = computed(() => ({ periodId: activePeriod.value?.id, status: statusFilter.value || undefined }))
const { data, isFetching, isError, error, refetch } = useContabilidadSalesCollections(params)
const all = computed(() => data.value?.collections ?? [])
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return all.value.filter((c) => {
    if (sourceFilter.value && c.sourceType !== sourceFilter.value) return false
    if (!q) return true
    return `${c.invoiceFullNumber} ${c.customerName} ${c.customerRuc} ${c.description}`.toLowerCase().includes(q)
  })
})
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(filtered, () => [search.value, statusFilter.value, sourceFilter.value])

const live = computed(() => all.value.filter((c) => !isCancelled(c.status)))
const collected = computed(() => sumBy(live.value, (c) => Number(c.amount)))
const fxTotal = computed(() => sumBy(live.value, (c) => Number(c.fxDifference)))
const bankCount = computed(() => live.value.filter((c) => c.sourceType === 'BANK').length)

const SOURCE_OPTIONS = [
  { value: '', label: 'Caja y bancos' },
  { value: 'BANK', label: 'Bancos' },
  { value: 'CASH', label: 'Caja' },
]
const activeFilterCount = computed(() => (statusFilter.value ? 1 : 0) + (sourceFilter.value ? 1 : 0))

const columns = [
  { key: 'collectionDate', label: 'Fecha', sortable: true, sortAccessor: (r: unknown) => (r as ContabilidadSalesCollectionDTO).collectionDate },
  { key: 'invoiceFullNumber', label: 'Comprobante' },
  { key: 'customerName', label: 'Cliente' },
  { key: 'source', label: 'Medio', help: 'Caja o cuenta bancaria donde ingresó el dinero.' },
  { key: 'amount', label: 'Importe', align: 'right' as const, help: 'Soles aplicados al comprobante; debajo, lo recibido en la moneda de la cuenta.' },
  { key: 'fx', label: 'Dif. cambio', align: 'right' as const, help: 'Ganancia (776) o pérdida (676) por la diferencia entre el TC del comprobante y el del día del cobro.' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: '', align: 'right' as const },
]

// Alta: comprobantes con saldo (de cualquier periodo)
const invoiceParams = computed(() => ({}))
const { data: invoicesData } = useContabilidadSalesInvoices(invoiceParams)
const settlementOptions = computed(() =>
  (invoicesData.value?.invoices ?? [])
    .filter((i) => balanceKind(i.status, i.balanceAmount) === 'open')
    .map((i) => ({
      id: i.id,
      fullNumber: i.fullNumber,
      partyName: i.customerName,
      currencyCode: i.currencyCode,
      exchangeRate: i.exchangeRate,
      openBalancePen: i.balanceAmount,
    })),
)
const newOpen = ref(false)
const createCollection = useContabilidadCreateSalesCollection()
async function onCreate(v: SettlementSubmit) {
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
    newOpen.value = false
  } catch {
    void 0
  }
}

const cancelTarget = ref<ContabilidadSalesCollectionDTO | null>(null)
const cancelOpen = ref(false)
const cancelCollection = useContabilidadCancelSalesCollection()
async function onCancel(body: CancelDocumentBody) {
  if (!cancelTarget.value) return
  try {
    await cancelCollection.mutateAsync({ id: cancelTarget.value.id, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}

function actions(c: ContabilidadSalesCollectionDTO): ActionItem[] {
  const items: ActionItem[] = [
    {
      label: 'Ver comprobante',
      icon: 'lucide:eye',
      onClick: () => void router.push({ name: 'contabilidad-ventas-comprobante-detalle', params: { id: c.invoiceId }, query: { tab: 'cobros' } }),
    },
  ]
  if (c.journalEntryId) {
    items.push({ label: 'Ver asiento', icon: 'lucide:book-open', onClick: () => void router.push({ name: 'contabilidad-asiento-detalle', params: { id: c.journalEntryId! } }) })
  }
  if (canWrite.value && !isCancelled(c.status)) {
    items.push({
      label: 'Anular',
      icon: 'lucide:circle-x',
      danger: true,
      separator: true,
      onClick: () => {
        cancelTarget.value = c
        cancelOpen.value = true
      },
    })
  }
  return items
}
const asRow = (r: unknown) => r as ContabilidadSalesCollectionDTO
const source = (c: ContabilidadSalesCollectionDTO) =>
  c.sourceType === 'BANK' ? `Banco ${c.bankCode ?? ''}`.trim() : `Caja ${c.cashBoxCode ?? ''}`.trim()

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: 'contabilidad_cobros',
    sheetName: 'Cobros',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Comprobante', key: 'invoice', width: 16 },
      { header: 'Documento', key: 'doc', width: 14 },
      { header: 'Cliente', key: 'customer', width: 32 },
      { header: 'Medio', key: 'source', width: 14 },
      { header: 'Moneda cuenta', key: 'currency', width: 10 },
      { header: 'Recibido (moneda cuenta)', key: 'foreign', width: 14 },
      { header: 'TC', key: 'rate', width: 8 },
      { header: 'Ingresó a caja (S/)', key: 'cash', width: 14 },
      { header: 'Aplicado (S/)', key: 'amount', width: 14 },
      { header: 'Dif. cambio (S/)', key: 'fx', width: 12 },
      { header: 'Glosa', key: 'desc', width: 30 },
      { header: 'Estado', key: 'status', width: 10 },
    ],
    rows: filtered.value.map((c) => ({
      date: formatDocDate(c.collectionDate),
      invoice: c.invoiceFullNumber,
      doc: c.customerRuc,
      customer: c.customerName,
      source: source(c),
      currency: c.currencyCode,
      foreign: c.foreignAmount ? Number(c.foreignAmount) : Number(c.cashAmount),
      rate: c.exchangeRate ? Number(c.exchangeRate) : null,
      cash: Number(c.cashAmount),
      amount: Number(c.amount),
      fx: Number(c.fxDifference),
      desc: c.description,
      status: DOCUMENT_ACTIVE_STATUS_LABELS[c.status] ?? c.status,
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Cobros"
      :subtitle="`Cobros a clientes registrados en ${periodName}.`"
      help="Cada cobro genera su movimiento de caja/banco y su asiento. En moneda extranjera el comprobante se cancela a su tipo de cambio y la diferencia con el del día va a ganancia o pérdida por diferencia de cambio."
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" class="flex-1 justify-center sm:flex-none" @click="newOpen = true">Registrar cobro</BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <StatsCard compact title="Cobrado del periodo" help="Cobros vigentes del periodo, en soles aplicados a los comprobantes." :value="formatMoney(collected, 'PEN')" :subtitle="countLabel(live.length, 'cobro', 'cobros')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:hand-coins" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Por bancos" help="Cobros recibidos en cuentas bancarias (el resto, en caja)." :value="String(bankCount)" :subtitle="`${live.length - bankCount} en caja`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:landmark" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Diferencia de cambio" help="Suma de ganancias (+) y pérdidas (−) por diferencia de cambio en los cobros del periodo." :value="formatMoney(fxTotal, 'PEN')" :subtitle="fxTotal >= 0 ? 'ganancia neta' : 'pérdida neta'" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:arrow-left-right" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="pageRows" :loading="isFetching && !data" empty-text="No hay cobros con estos filtros." row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por comprobante, cliente o glosa…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.contabilidad.cobros.filtros" @clear="statusFilter = ''; sourceFilter = ''">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormSelect :model-value="statusFilter" label="Estado" :options="ACTIVE_STATUS_FILTER_OPTIONS" @update:model-value="statusFilter = ($event as string | null) ?? ''" />
                <FormSelect :model-value="sourceFilter" label="Medio" :options="SOURCE_OPTIONS" @update:model-value="sourceFilter = ($event as string | null) ?? ''" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="whitespace-nowrap px-4 py-3 text-sm">{{ formatDocDate(asRow(row).collectionDate) }}</td>
            <td class="px-4 py-3 font-mono text-sm whitespace-nowrap">{{ asRow(row).invoiceFullNumber }}</td>
            <td class="px-4 py-3 text-sm">
              <div>{{ asRow(row).customerName }}</div>
              <div class="font-mono text-xs whitespace-nowrap text-gray-500">{{ asRow(row).customerRuc }}</div>
            </td>
            <td class="px-4 py-3 text-sm whitespace-nowrap">{{ source(asRow(row)) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums" :class="isCancelled(asRow(row).status) ? 'text-gray-400 line-through' : ''">
              {{ formatMoney(asRow(row).amount, 'PEN') }}
              <span v-if="asRow(row).foreignAmount" class="block text-xs text-gray-500">{{ formatMoney(asRow(row).foreignAmount, asRow(row).currencyCode) }} · TC {{ asRow(row).exchangeRate }}</span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              <span :class="Number(asRow(row).fxDifference) > 0 ? 'text-success-600' : Number(asRow(row).fxDifference) < 0 ? 'text-error-600' : 'text-gray-400'">
                {{ Number(asRow(row).fxDifference) ? formatMoney(asRow(row).fxDifference, 'PEN') : '—' }}
              </span>
            </td>
            <td class="px-4 py-3">
              <Badge :variant="documentStatusVariant(asRow(row).status)">{{ DOCUMENT_ACTIVE_STATUS_LABELS[asRow(row).status] ?? asRow(row).status }}</Badge>
            </td>
            <td class="px-4 py-3 text-right"><ActionsDropdown :items="actions(asRow(row))" /></td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ContabilidadSettlementFormModal
      v-model:open="newOpen"
      kind="COLLECTION"
      :invoices="settlementOptions"
      :saving="createCollection.isPending.value"
      @submit="onCreate"
    />
    <ContabilidadCancelDocumentModal
      v-model:open="cancelOpen"
      title="Anular cobro"
      :document-label="cancelTarget ? `${cancelTarget.invoiceFullNumber} · ${formatDocDate(cancelTarget.collectionDate)} · ${formatMoney(cancelTarget.amount, 'PEN')}` : ''"
      consequence="Se revierte el asiento, se anula el movimiento de caja/banco y el saldo del comprobante vuelve a quedar pendiente."
      :loading="cancelCollection.isPending.value"
      @confirm="onCancel"
    />
  </div>
</template>
