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
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { documentStatusVariant, formatDocDate, isCancelled, periodLabel, sumBy } from '../../../../domain/document-rules'
import { ACTIVE_STATUS_FILTER_OPTIONS, DOCUMENT_ACTIVE_STATUS_LABELS } from '../../../../domain/document.types'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import ContabilidadNoteFormModal, { type NoteSubmit } from '../../../../presentation/components/ContabilidadNoteFormModal.vue'
import {
  PURCHASE_TAX_AFFECTATION_LABELS,
  type CancelDocumentBody,
  type ContabilidadPurchaseNoteDTO,
} from '../../domain/purchases.types'
import {
  useContabilidadCancelPurchaseCreditNote,
  useContabilidadCancelPurchaseDebitNote,
  useContabilidadCreatePurchaseCreditNote,
  useContabilidadCreatePurchaseDebitNote,
  useContabilidadPurchaseCreditNotes,
  useContabilidadPurchaseDebitNotes,
  useContabilidadPurchaseInvoices,
} from '../composables/useContabilidadPurchases'
/** Notas de crédito o de débito de proveedores del periodo (según la ruta), con alta y anulación. */

const route = useRoute()
const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const isCredit = computed(() => route.meta.noteKind !== 'DEBIT')
const noun = computed(() => (isCredit.value ? 'nota de crédito' : 'nota de débito'))
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const statusFilter = ref('')

const params = computed(() => ({ periodId: activePeriod.value?.id }))
const credit = useContabilidadPurchaseCreditNotes(params)
const debit = useContabilidadPurchaseDebitNotes(params)
const query = computed(() => (isCredit.value ? credit : debit))
const all = computed<ContabilidadPurchaseNoteDTO[]>(() =>
  isCredit.value ? (credit.data.value?.creditNotes ?? []) : (debit.data.value?.debitNotes ?? []),
)
const loading = computed(() => query.value.isFetching.value && !query.value.data.value)

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return all.value.filter((n) => {
    if (statusFilter.value && n.status !== statusFilter.value) return false
    if (!q) return true
    return `${n.fullNumber} ${n.invoiceFullNumber ?? ''} ${n.supplierName} ${n.supplierRuc}`.toLowerCase().includes(q)
  })
})
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(filtered, () => [search.value, statusFilter.value, isCredit.value])

const live = computed(() => all.value.filter((n) => !isCancelled(n.status)))
const liveTotal = computed(() => sumBy(live.value, (n) => Number(n.totalAmount)))
const cancelledCount = computed(() => all.value.length - live.value.length)

const columns = [
  { key: 'fullNumber', label: 'Nota' },
  { key: 'issueDate', label: 'Emisión', sortable: true, sortAccessor: (r: unknown) => (r as ContabilidadPurchaseNoteDTO).issueDate },
  { key: 'invoiceFullNumber', label: 'Modifica a', help: 'Comprobante al que afecta la nota (uno solo). Hereda su moneda y afectación.' },
  { key: 'supplierName', label: 'Proveedor' },
  { key: 'totalAmount', label: 'Total', align: 'right' as const, help: 'Base + IGV + IPM, en soles al TC del comprobante.' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: '', align: 'right' as const },
]

// Alta
const invoiceParams = computed(() => ({}))
const { data: invoicesData } = useContabilidadPurchaseInvoices(invoiceParams)
const noteOptions = computed(() =>
  (invoicesData.value?.invoices ?? [])
    .filter((i) => !isCancelled(i.status))
    .map((i) => ({
      id: i.id,
      fullNumber: i.fullNumber,
      partyName: i.supplierName,
      documentType: i.documentType,
      currencyCode: i.currencyCode,
      exchangeRate: i.exchangeRate,
      taxAffectation: i.taxAffectation,
      issueDate: i.issueDate,
      balancePen: i.balanceAmount,
    })),
)
const newOpen = ref(false)
const createCredit = useContabilidadCreatePurchaseCreditNote()
const createDebit = useContabilidadCreatePurchaseDebitNote()
async function onCreate(v: NoteSubmit) {
  try {
    await (isCredit.value ? createCredit : createDebit).mutateAsync({ ...v, series: v.series ?? '', number: v.number ?? '' })
    newOpen.value = false
  } catch {
    void 0
  }
}

// Anulación
const cancelTarget = ref<ContabilidadPurchaseNoteDTO | null>(null)
const cancelOpen = ref(false)
const cancelCredit = useContabilidadCancelPurchaseCreditNote()
const cancelDebit = useContabilidadCancelPurchaseDebitNote()
async function onCancel(body: CancelDocumentBody) {
  if (!cancelTarget.value) return
  try {
    await (isCredit.value ? cancelCredit : cancelDebit).mutateAsync({ id: cancelTarget.value.id, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}

function actions(n: ContabilidadPurchaseNoteDTO): ActionItem[] {
  const items: ActionItem[] = []
  if (n.invoiceId) {
    items.push({
      label: 'Ver comprobante',
      icon: 'lucide:eye',
      onClick: () => void router.push({ name: 'contabilidad-compras-comprobante-detalle', params: { id: n.invoiceId! }, query: { tab: 'notas' } }),
    })
  }
  if (n.journalEntryId) {
    items.push({
      label: 'Ver asiento',
      icon: 'lucide:book-open',
      onClick: () => void router.push({ name: 'contabilidad-asiento-detalle', params: { id: n.journalEntryId! } }),
    })
  }
  if (canWrite.value && !isCancelled(n.status)) {
    items.push({
      label: 'Anular',
      icon: 'lucide:circle-x',
      danger: true,
      separator: true,
      onClick: () => {
        cancelTarget.value = n
        cancelOpen.value = true
      },
    })
  }
  return items
}
const asRow = (r: unknown) => r as ContabilidadPurchaseNoteDTO

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `contabilidad_${isCredit.value ? 'notas_credito' : 'notas_debito'}_compra`,
    sheetName: isCredit.value ? 'Notas de crédito' : 'Notas de débito',
    columns: [
      { header: 'Nota', key: 'number', width: 16 },
      { header: 'Emisión', key: 'date', width: 12 },
      { header: 'Modifica a', key: 'invoice', width: 16 },
      { header: 'Documento', key: 'doc', width: 14 },
      { header: 'Proveedor', key: 'customer', width: 34 },
      { header: 'Afectación', key: 'aff', width: 12 },
      { header: 'Base (S/)', key: 'base', width: 12 },
      { header: 'IGV + IPM (S/)', key: 'igv', width: 12 },
      { header: 'Total (S/)', key: 'total', width: 12 },
      { header: 'Motivo', key: 'reason', width: 30 },
      { header: 'Estado', key: 'status', width: 10 },
    ],
    rows: filtered.value.map((n) => ({
      number: n.fullNumber,
      date: formatDocDate(n.issueDate),
      invoice: n.invoiceFullNumber ?? '',
      doc: n.supplierRuc,
      customer: n.supplierName,
      aff: PURCHASE_TAX_AFFECTATION_LABELS[n.taxAffectation] ?? n.taxAffectation,
      base: Number(n.taxableBase),
      igv: Number(n.igvAmount),
      total: Number(n.totalAmount),
      reason: n.reason ?? '',
      status: DOCUMENT_ACTIVE_STATUS_LABELS[n.status] ?? n.status,
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      :title="isCredit ? 'Notas de crédito' : 'Notas de débito'"
      :subtitle="`Notas recibidas de proveedores en ${periodName}. Cada nota modifica un solo comprobante.`"
      :help="isCredit ? 'Nota de crédito (07) emitida por el proveedor: reduce lo que se le debe (descuentos, devoluciones). Se registra con su serie y número.' : 'Nota de débito (08) emitida por el proveedor: aumenta lo que se le debe (intereses, penalidades, mayor valor).'"
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" class="flex-1 justify-center sm:flex-none" :disabled="!activePeriod" @click="newOpen = true">
            Nueva {{ noun }}
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <StatsCard compact title="Vigentes" :value="String(live.length)" :subtitle="periodName" :loading="loading">
        <template #icon><AppIcon :icon="isCredit ? 'lucide:file-minus' : 'lucide:file-plus'" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Importe" :help="`Total de las ${noun}s vigentes del periodo, en soles.`" :value="formatMoney(liveTotal, 'PEN')" :loading="loading">
        <template #icon><AppIcon icon="lucide:coins" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Anuladas" help="Notas anuladas en el periodo: su asiento se revirtió y el saldo del comprobante se restituyó." :value="String(cancelledCount)" :loading="loading">
        <template #icon><AppIcon icon="lucide:circle-x" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="query.isError.value" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(query.error.value) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => query.refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="pageRows" :loading="loading" :empty-text="`No hay ${noun}s con estos filtros.`" row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por nota, comprobante o proveedor…" />
            </div>
            <CollapsibleFilters :active-count="statusFilter ? 1 : 0" storage-key="markap.contabilidad.compras-notas.filtros" @clear="statusFilter = ''">
              <FormSelect
                :model-value="statusFilter"
                label="Estado"
                :options="ACTIVE_STATUS_FILTER_OPTIONS"
                @update:model-value="statusFilter = ($event as string | null) ?? ''"
              />
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3 font-mono text-sm font-medium whitespace-nowrap">{{ asRow(row).fullNumber }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">{{ formatDocDate(asRow(row).issueDate) }}</td>
            <td class="px-4 py-3 font-mono text-sm whitespace-nowrap">{{ asRow(row).invoiceFullNumber ?? '—' }}</td>
            <td class="px-4 py-3 text-sm">
              <div>{{ asRow(row).supplierName }}</div>
              <div class="font-mono text-xs whitespace-nowrap text-gray-500">{{ asRow(row).supplierRuc }}</div>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums" :class="isCancelled(asRow(row).status) ? 'text-gray-400 line-through' : ''">
              {{ formatMoney(asRow(row).totalAmount, 'PEN') }}
              <span v-if="asRow(row).foreignTotalAmount" class="block text-xs text-gray-500">{{ formatMoney(asRow(row).foreignTotalAmount, asRow(row).currencyCode) }}</span>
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

    <ContabilidadNoteFormModal
      v-model:open="newOpen"
      side="PURCHASE"
      :note-kind="isCredit ? 'CREDIT' : 'DEBIT'"
      :invoices="noteOptions"
      :saving="createCredit.isPending.value || createDebit.isPending.value"
      @submit="onCreate"
    />
    <ContabilidadCancelDocumentModal
      v-model:open="cancelOpen"
      :title="`Anular ${noun}`"
      :document-label="cancelTarget ? `${cancelTarget.fullNumber} · modifica ${cancelTarget.invoiceFullNumber ?? '—'}` : ''"
      :consequence="isCredit ? 'Se revierte su asiento y se restituye el saldo del comprobante.' : 'Se revierte su asiento y se descuenta del saldo del comprobante.'"
      :loading="cancelCredit.isPending.value || cancelDebit.isPending.value"
      @confirm="onCancel"
    />
  </div>
</template>
