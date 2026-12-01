<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { useService } from '@shared/presentation/di/services'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatDateTime, toCalendarDateString } from '@shared/utils/formatters'
import { formatMoney, isForeignCurrency } from '../../../../domain/currency'
import { contabilidadCpeRepositoryKey } from '../../../facturacion-electronica/application/ports/contabilidad-cpe.port'
import { useContabilidadEmitSalesInvoice } from '../../../facturacion-electronica/presentation/composables/useContabilidadCpe'
import {
  IDENTITY_DOC_TYPE_LABELS,
  balanceKind,
  displayBalance,
  documentTypeLabel,
  formatDocDate,
  isCancelled,
  isOverdue,
} from '../../../../domain/document-rules'
import { SALES_CPE_STATUS_LABELS, SALES_STATUS_LABELS, SALES_TAX_AFFECTATION_LABELS, canEmitCpe, salesCpeStatusVariant, salesStatusVariant } from '../../domain/sales.types'
import { DOCUMENT_ACTIVE_STATUS_LABELS, type CancelDocumentBody } from '../../../../domain/document.types'
import {
  useContabilidadCancelSalesCollection,
  useContabilidadCancelSalesCreditNote,
  useContabilidadCancelSalesDebitNote,
  useContabilidadCancelSalesInvoice,
  useContabilidadCreateSalesCollection,
  useContabilidadCreateSalesCreditNote,
  useContabilidadCreateSalesDebitNote,
  useContabilidadSalesCollections,
  useContabilidadSalesCreditNotes,
  useContabilidadSalesDebitNotes,
  useContabilidadSalesInvoice,
} from '../composables/useContabilidadSales'
import {
  useCancelLinkedTaxDocument,
  useLinkedTaxDocuments,
} from '../../../../presentation/composables/useContabilidadDocumentSupport'
import { LINKED_TAX_CANCEL_TEXT, linkedTaxLabel } from '../../../../domain/document-rules'
import type { LinkedTaxDocumentKind } from '../../../../domain/document.types'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import ContabilidadSettlementFormModal, { type SettlementSubmit } from '../../../../presentation/components/ContabilidadSettlementFormModal.vue'
import ContabilidadNoteFormModal, { type NoteSubmit } from '../../../../presentation/components/ContabilidadNoteFormModal.vue'
import ContabilidadDocumentJournalCard from '../../../../presentation/components/ContabilidadDocumentJournalCard.vue'
import ContabilidadLinkedTaxesTable from '../../../../presentation/components/ContabilidadLinkedTaxesTable.vue'
import ContabilidadDocumentMovementsTable, { type DocumentMovementRow } from '../../../../presentation/components/ContabilidadDocumentMovementsTable.vue'
import { countLabel } from '../../../../domain/plural'
/**
 * Ficha del comprobante de venta: Resumen · Notas · Cobros · Retenciones/Detracciones ·
 * Asiento · CPE (`?tab=`). Anulación con motivo; anulado → saldo «—».
 */

const { canWrite } = useApplicationAccess('contabilidad')
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))
const today = toCalendarDateString()

const TABS = [
  { id: 'resumen', label: 'Resumen', icon: 'lucide:layout-dashboard' },
  { id: 'notas', label: 'Notas', icon: 'lucide:file-diff' },
  { id: 'cobros', label: 'Cobros', icon: 'lucide:hand-coins' },
  { id: 'tributos', label: 'Retenciones y detracciones', icon: 'lucide:percent' },
  { id: 'asiento', label: 'Asiento', icon: 'lucide:book-open' },
  { id: 'cpe', label: 'CPE', icon: 'lucide:send' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (v: unknown): v is TabId => TABS.some((t) => t.id === v)
const activeTab = computed<TabId>({
  get: () => {
    const q = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
    return isTab(q) ? q : 'resumen'
  },
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})

const { data: invoice, isLoading, isError } = useContabilidadSalesInvoice(id)
const cancelled = computed(() => !!invoice.value && isCancelled(invoice.value.status))
const kind = computed(() => (invoice.value ? balanceKind(invoice.value.status, invoice.value.balanceAmount) : 'settled'))
const balance = computed(() => (invoice.value ? displayBalance(invoice.value.status, invoice.value.balanceAmount) : null))
const cur = computed(() => invoice.value?.currencyCode ?? 'PEN')
const foreign = computed(() => isForeignCurrency(cur.value))
const pen = (v: string | number | null | undefined) => formatMoney(v ?? 0, 'PEN')
const isBoleta = computed(() => invoice.value?.documentType === 'BOLETA')

// Notas y cobros del comprobante
// Notas del comprobante filtradas en el servidor (invoiceId).
const noteParams = computed(() => ({ invoiceId: id.value }))
const { data: creditData, isFetching: loadingCredit } = useContabilidadSalesCreditNotes(noteParams)
const { data: debitData, isFetching: loadingDebit } = useContabilidadSalesDebitNotes(noteParams)
const collectionParams = computed(() => ({ invoiceId: id.value }))
const { data: collectionsData, isFetching: loadingCollections } = useContabilidadSalesCollections(collectionParams)

const noteRows = computed<DocumentMovementRow[]>(() => [
  ...(creditData.value?.creditNotes ?? [])
    .map((n) => ({
      id: n.id,
      kind: 'CREDIT' as const,
      label: 'Nota de crédito',
      number: n.fullNumber,
      date: n.issueDate,
      detail: n.reason,
      amountPen: n.totalAmount,
      foreign: n.foreignTotalAmount ? formatMoney(n.foreignTotalAmount, n.currencyCode) : null,
      status: n.status,
      cancelReason: n.cancelReason,
      journalEntryId: n.journalEntryId,
    })),
  ...(debitData.value?.debitNotes ?? [])
    .map((n) => ({
      id: n.id,
      kind: 'DEBIT' as const,
      label: 'Nota de débito',
      number: n.fullNumber,
      date: n.issueDate,
      detail: n.reason,
      amountPen: n.totalAmount,
      foreign: n.foreignTotalAmount ? formatMoney(n.foreignTotalAmount, n.currencyCode) : null,
      status: n.status,
      cancelReason: n.cancelReason,
      journalEntryId: n.journalEntryId,
    })),
])
const collectionRows = computed<DocumentMovementRow[]>(() =>
  (collectionsData.value?.collections ?? []).map((c) => ({
    id: c.id,
    kind: 'SETTLEMENT' as const,
    label: c.sourceType === 'BANK' ? `Banco ${c.bankCode ?? ''}`.trim() : `Caja ${c.cashBoxCode ?? ''}`.trim(),
    number: null,
    date: c.collectionDate,
    detail: c.description,
    amountPen: c.amount,
    foreign: c.foreignAmount ? formatMoney(c.foreignAmount, c.currencyCode) : null,
    fxDifference: c.fxDifference,
    status: c.status,
    cancelReason: c.cancelReason,
    journalEntryId: c.journalEntryId,
  })),
)

const linkedRef = computed(() => (invoice.value ? { id: invoice.value.id, side: 'SALES' as const } : null))
const linkedEnabled = computed(() => activeTab.value === 'tributos')
const { rows: linkedRows, query: linkedQuery } = useLinkedTaxDocuments(linkedRef, linkedEnabled)

// ── Acciones ──
const goList = () => router.push({ name: isBoleta.value ? 'contabilidad-ventas-boletas' : 'contabilidad-ventas-facturas' })

const settlementOptions = computed(() =>
  invoice.value
    ? [
        {
          id: invoice.value.id,
          fullNumber: invoice.value.fullNumber,
          partyName: invoice.value.customerName,
          currencyCode: invoice.value.currencyCode,
          exchangeRate: invoice.value.exchangeRate,
          openBalancePen: invoice.value.balanceAmount,
        },
      ]
    : [],
)
const noteOptions = computed(() =>
  invoice.value
    ? [
        {
          id: invoice.value.id,
          fullNumber: invoice.value.fullNumber,
          partyName: invoice.value.customerName,
          documentType: invoice.value.documentType,
          currencyCode: invoice.value.currencyCode,
          exchangeRate: invoice.value.exchangeRate,
          taxAffectation: invoice.value.taxAffectation,
          issueDate: invoice.value.issueDate,
          balancePen: invoice.value.balanceAmount,
        },
      ]
    : [],
)

const collectOpen = ref(false)
const createCollection = useContabilidadCreateSalesCollection()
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

const noteOpen = ref(false)
const noteKind = ref<'CREDIT' | 'DEBIT'>('CREDIT')
const createCredit = useContabilidadCreateSalesCreditNote()
const createDebit = useContabilidadCreateSalesDebitNote()
function openNote(k: 'CREDIT' | 'DEBIT') {
  noteKind.value = k
  noteOpen.value = true
}
async function onNote(v: NoteSubmit) {
  try {
    await (noteKind.value === 'CREDIT' ? createCredit : createDebit).mutateAsync(v)
    noteOpen.value = false
  } catch {
    void 0
  }
}

// Anulaciones (comprobante, notas y cobros) con el mismo modal
type CancelTarget = {
  type: 'INVOICE' | 'CREDIT' | 'DEBIT' | 'SETTLEMENT' | LinkedTaxDocumentKind
  id: string
  label: string
}
const cancelTarget = ref<CancelTarget | null>(null)
const cancelOpen = ref(false)
const cancelInvoice = useContabilidadCancelSalesInvoice()
const cancelCredit = useContabilidadCancelSalesCreditNote()
const cancelDebit = useContabilidadCancelSalesDebitNote()
const cancelCollection = useContabilidadCancelSalesCollection()
const cancelLinkedTax = useCancelLinkedTaxDocument()
const cancelling = computed(
  () =>
    cancelInvoice.isPending.value ||
    cancelCredit.isPending.value ||
    cancelDebit.isPending.value ||
    cancelCollection.isPending.value ||
    cancelLinkedTax.isPending.value,
)
const CANCEL_TEXT: Record<CancelTarget['type'], { title: string; consequence: string }> = {
  INVOICE: {
    title: 'Anular comprobante',
    consequence: 'Se revierte el asiento de venta y el comprobante queda «Anulado» sin saldo. Solo es posible sin cobros vigentes.',
  },
  CREDIT: { title: 'Anular nota de crédito', consequence: 'Se revierte su asiento y se restituye el saldo del comprobante.' },
  DEBIT: { title: 'Anular nota de débito', consequence: 'Se revierte su asiento y se descuenta del saldo del comprobante.' },
  SETTLEMENT: {
    title: 'Anular cobro',
    consequence: 'Se revierte el asiento, se anula el movimiento de caja/banco y el saldo del comprobante vuelve a estar pendiente.',
  },
  ...LINKED_TAX_CANCEL_TEXT,
}
function askCancel(t: CancelTarget) {
  cancelTarget.value = t
  cancelOpen.value = true
}
async function onCancel(body: CancelDocumentBody) {
  const t = cancelTarget.value
  if (!t) return
  try {
    if (t.type === 'INVOICE') await cancelInvoice.mutateAsync({ id: t.id, body })
    else if (t.type === 'CREDIT') await cancelCredit.mutateAsync({ id: t.id, body })
    else if (t.type === 'DEBIT') await cancelDebit.mutateAsync({ id: t.id, body })
    else if (t.type === 'SETTLEMENT') await cancelCollection.mutateAsync({ id: t.id, body })
    else await cancelLinkedTax.mutateAsync({ kind: t.type, id: t.id, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}

// CPE
const cpeRepo = useService(contabilidadCpeRepositoryKey)
const emitCpe = useContabilidadEmitSalesInvoice()
async function doEmit() {
  if (!invoice.value) return
  const ok = await markapAlert.confirm({
    title: 'Emitir comprobante electrónico',
    text: `Se genera el XML UBL 2.1 de ${invoice.value.fullNumber} y se envía al proveedor configurado.`,
    confirmText: 'Emitir',
  })
  if (ok) emitCpe.mutate(invoice.value.id)
}
async function download(kind: 'xml' | 'cdr') {
  if (!invoice.value?.electronicLogId) return
  try {
    await cpeRepo.downloadArtifact(invoice.value.electronicLogId, kind)
  } catch {
    void markapAlert.toast.error(`No se pudo descargar el ${kind.toUpperCase()}`)
  }
}

const breakdown = computed(() => {
  const i = invoice.value
  if (!i) return []
  const n = (v: string | null | undefined) => Number(v ?? 0)
  return [
    { label: 'Total del comprobante', value: n(i.totalAmount), sign: '' },
    { label: 'Notas de débito', value: n(i.debitedAmount), sign: '+', help: 'Aumentan lo que debe el cliente.' },
    { label: 'Percepción', value: n(i.perceptionAmount), sign: '+', help: 'Percepción del IGV cobrada al cliente (si la empresa es agente de percepción).' },
    { label: 'Notas de crédito', value: n(i.creditedAmount), sign: '−' },
    { label: 'Cobros', value: n(i.collectedAmount), sign: '−' },
    { label: 'Retención sufrida', value: n(i.retentionAmount), sign: '−', help: 'IGV retenido por el cliente agente de retención (3%). Reduce el IGV por pagar.' },
    { label: 'Detracción', value: n(i.detraccionAmount), sign: '−', help: 'Depositada por el cliente en la cuenta del Banco de la Nación de la empresa.' },
  ].filter((r) => r.sign === '' || r.value !== 0)
})
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      :title="invoice ? invoice.fullNumber : 'Comprobante de venta'"
      :subtitle="invoice ? `${documentTypeLabel(invoice.documentType)} · ${invoice.customerName}` : undefined"
      back
      @back="goList"
    >
      <template #badges>
        <Badge v-if="invoice" :variant="salesStatusVariant(invoice.status)">{{ SALES_STATUS_LABELS[invoice.status] ?? invoice.status }}</Badge>
      </template>
      <template #actions>
        <div v-if="invoice && canWrite && !cancelled" class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton v-if="invoice.status === 'PENDING'" variant="outline" icon="lucide:circle-x" class="flex-1 sm:flex-none" @click="askCancel({ type: 'INVOICE', id: invoice.id, label: `${invoice.fullNumber} · ${invoice.customerName}` })">
            Anular
          </BaseButton>
          <BaseButton variant="outline" icon="lucide:file-minus" class="flex-1 sm:flex-none" @click="openNote('CREDIT')">Nota de crédito</BaseButton>
          <BaseButton v-if="kind === 'open'" variant="primary" icon="lucide:hand-coins" class="flex-1 sm:flex-none" @click="collectOpen = true">Registrar cobro</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading" class="py-24" />
    <p v-else-if="isError || !invoice" class="py-16 text-center text-sm text-gray-500">No se encontró el comprobante.</p>

    <template v-else>
      <BaseAlert v-if="cancelled" type="error" title="Comprobante anulado">
        {{ invoice.cancelReason ?? 'Sin motivo registrado.' }}
        <span v-if="invoice.cancelledAt" class="block text-xs">Anulado el {{ formatDateTime(invoice.cancelledAt) }}.</span>
      </BaseAlert>

      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatsCard compact title="Total" :value="foreign && invoice.foreignTotalAmount ? formatMoney(invoice.foreignTotalAmount, cur) : pen(invoice.totalAmount)" :subtitle="foreign ? `${pen(invoice.totalAmount)} al TC ${invoice.exchangeRate}` : SALES_TAX_AFFECTATION_LABELS[invoice.taxAffectation]">
          <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Cobrado" help="Cobros vigentes aplicados al comprobante, en soles a su tipo de cambio." :value="pen(invoice.collectedAmount)" :subtitle="countLabel(collectionRows.filter((c) => c.status !== 'CANCELLED').length, 'cobro', 'cobros')">
          <template #icon><AppIcon icon="lucide:hand-coins" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          :title="kind === 'advance' ? 'Anticipo' : 'Saldo'"
          help="Total + notas de débito + percepción − notas de crédito − cobros − retención − detracción. Negativo = el cliente pagó de más (anticipo). Anulado: «—»."
          :value="balance === null ? '—' : pen(Math.abs(balance))"
          :subtitle="cancelled ? 'Anulado' : kind === 'advance' ? 'a favor del cliente' : foreign && invoice.foreignBalanceAmount ? formatMoney(invoice.foreignBalanceAmount, cur) : kind === 'settled' ? 'cancelado' : 'pendiente'"
        >
          <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Vencimiento" :value="formatDocDate(invoice.dueDate)" :subtitle="isOverdue(invoice, today) ? 'Vencido' : invoice.dueDate ? 'al crédito' : 'al contado'">
          <template #icon><AppIcon icon="lucide:calendar-clock" :size="20" :class="isOverdue(invoice, today) ? 'text-error-500' : ''" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <div v-if="activeTab === 'resumen'" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div class="space-y-6 xl:col-span-2">
          <FormSectionCard title="Importes" subtitle="Del total del comprobante a su saldo">
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Base imponible</dt><dd class="tabular-nums">{{ pen(invoice.taxableBase) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">IGV</dt><dd class="tabular-nums">{{ pen(invoice.igvPartAmount) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">IPM</dt><dd class="tabular-nums">{{ pen(invoice.ipmAmount) }}</dd></div>
              <div v-for="r in breakdown" :key="r.label" class="flex justify-between gap-3" :class="r.sign === '' ? 'border-t border-gray-100 pt-2 font-medium dark:border-gray-800' : ''">
                <dt class="text-gray-500">{{ r.sign }} {{ r.label }}</dt>
                <dd class="tabular-nums">{{ pen(r.value) }}</dd>
              </div>
              <div class="flex justify-between gap-3 border-t border-gray-100 pt-2 text-base font-semibold dark:border-gray-800">
                <dt>{{ kind === 'advance' ? 'Anticipo del cliente' : 'Saldo' }}</dt>
                <dd class="tabular-nums" :class="kind === 'advance' ? 'text-blue-light-600' : ''">{{ balance === null ? '—' : pen(Math.abs(balance)) }}</dd>
              </div>
            </dl>
          </FormSectionCard>
          <FormSectionCard title="Datos del comprobante">
            <dl class="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Tipo</dt><dd>{{ documentTypeLabel(invoice.documentType) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Emisión</dt><dd>{{ formatDocDate(invoice.issueDate) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Cliente</dt><dd class="text-right">{{ invoice.customerName }}</dd></div>
              <div class="flex justify-between gap-3">
                <dt class="text-gray-500">{{ IDENTITY_DOC_TYPE_LABELS[invoice.customerDocType] ?? 'Documento' }}</dt>
                <dd class="font-mono whitespace-nowrap">{{ invoice.customerRuc }}</dd>
              </div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Moneda</dt><dd>{{ cur }}{{ foreign ? ` · TC ${invoice.exchangeRate}` : '' }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Afectación</dt><dd>{{ SALES_TAX_AFFECTATION_LABELS[invoice.taxAffectation] ?? invoice.taxAffectation }}</dd></div>
              <div class="flex justify-between gap-3 sm:col-span-2"><dt class="text-gray-500">Cuenta de ingreso</dt><dd class="text-right">{{ invoice.incomeAccountCode }} — {{ invoice.incomeAccountName }}</dd></div>
              <div v-if="invoice.notes" class="sm:col-span-2"><dt class="text-gray-500">Notas</dt><dd class="mt-1 whitespace-pre-line">{{ invoice.notes }}</dd></div>
            </dl>
          </FormSectionCard>
        </div>
        <FormSectionCard title="Seguimiento" class="xl:sticky xl:top-24">
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-gray-500">Registrado</dt><dd>{{ formatDateTime(invoice.createdAt) }}</dd></div>
            <div class="flex justify-between gap-3">
              <dt class="text-gray-500">SUNAT</dt>
              <dd><Badge :variant="salesCpeStatusVariant(invoice.electronicStatus)">{{ SALES_CPE_STATUS_LABELS[invoice.electronicStatus] ?? invoice.electronicStatus }}</Badge></dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-gray-500">Asiento</dt>
              <dd><BaseButton v-if="invoice.journalEntryId" variant="link" size="sm" @click="activeTab = 'asiento'">Ver asiento</BaseButton><span v-else>—</span></dd>
            </div>
          </dl>
        </FormSectionCard>
      </div>

      <div v-else-if="activeTab === 'notas'" class="space-y-4">
        <div v-if="canWrite && !cancelled" class="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <BaseButton variant="outline" icon="lucide:file-plus" @click="openNote('DEBIT')">Nota de débito</BaseButton>
          <BaseButton variant="primary" icon="lucide:file-minus" @click="openNote('CREDIT')">Nota de crédito</BaseButton>
        </div>
        <ContabilidadDocumentMovementsTable
          :rows="noteRows"
          :loading="loadingCredit || loadingDebit"
          number-label="Nota"
          empty-text="Este comprobante no tiene notas de crédito ni de débito."
          :status-labels="DOCUMENT_ACTIVE_STATUS_LABELS"
          :can-cancel="canWrite"
          @cancel="(r) => askCancel({ type: r.kind === 'DEBIT' ? 'DEBIT' : 'CREDIT', id: r.id, label: `${r.number} · ${invoice!.fullNumber}` })"
        />
      </div>

      <div v-else-if="activeTab === 'cobros'" class="space-y-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Cobrado <strong>{{ pen(invoice.collectedAmount) }}</strong> · saldo <strong>{{ balance === null ? '—' : pen(balance) }}</strong>
          </p>
          <BaseButton v-if="canWrite && kind === 'open'" variant="primary" icon="lucide:plus" class="w-full sm:w-auto" @click="collectOpen = true">Registrar cobro</BaseButton>
        </div>
        <ContabilidadDocumentMovementsTable
          :rows="collectionRows"
          :loading="loadingCollections"
          number-label="Medio"
          empty-text="Aún no hay cobros."
          :status-labels="DOCUMENT_ACTIVE_STATUS_LABELS"
          :can-cancel="canWrite"
          show-fx
          @cancel="(r) => askCancel({ type: 'SETTLEMENT', id: r.id, label: `Cobro del ${formatDocDate(r.date)} · ${pen(r.amountPen)}` })"
        />
      </div>

      <div v-else-if="activeTab === 'tributos'" class="space-y-4">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatsCard compact title="Retención" help="IGV retenido por el cliente (agente de retención, 3%)." :value="pen(invoice.retentionAmount)" />
          <StatsCard compact title="Detracción" help="Monto depositado por el cliente en la cuenta de detracciones del Banco de la Nación." :value="pen(invoice.detraccionAmount)" />
          <StatsCard compact title="Percepción" help="Percepción de IGV cobrada al cliente (si la empresa es agente de percepción)." :value="pen(invoice.perceptionAmount)" />
        </div>
        <ContabilidadLinkedTaxesTable
          :rows="linkedRows"
          :loading="linkedQuery.isFetching.value"
          :can-cancel="canWrite"
          @cancel="(r) => askCancel({ type: r.kind, id: r.id, label: linkedTaxLabel(r) })"
        />
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Se registran en
          <RouterLink :to="{ name: 'contabilidad-tributos-retenciones' }" class="text-brand-500 hover:underline">Retenciones</RouterLink>,
          <RouterLink :to="{ name: 'contabilidad-tributos-detracciones' }" class="text-brand-500 hover:underline">Detracciones</RouterLink> y
          <RouterLink :to="{ name: 'contabilidad-tributos-percepciones' }" class="text-brand-500 hover:underline">Percepciones</RouterLink>, vinculadas a este comprobante.
        </p>
      </div>

      <ContabilidadDocumentJournalCard v-else-if="activeTab === 'asiento'" :journal-entry-id="invoice.journalEntryId" />

      <BaseCard v-else class="block">
        <div class="space-y-4">
          <div class="flex flex-wrap items-center gap-3">
            <Badge :variant="salesCpeStatusVariant(invoice.electronicStatus)">{{ SALES_CPE_STATUS_LABELS[invoice.electronicStatus] ?? invoice.electronicStatus }}</Badge>
            <span class="text-sm text-gray-600 dark:text-gray-400">{{ documentTypeLabel(invoice.documentType) }} · {{ invoice.fullNumber }}</span>
          </div>
          <BaseAlert v-if="invoice.electronicStatus === 'SIMULATED'" type="warning" title="Emisión simulada">
            El proveedor configurado es de pruebas: el comprobante no tiene validez ante SUNAT.
          </BaseAlert>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Facturas y sus notas se envían hasta 3 días calendario desde el día siguiente a la emisión; las boletas, individualmente o en el resumen diario hasta el 7.º día.
          </p>
          <div class="flex flex-col gap-2 sm:flex-row">
            <BaseButton v-if="invoice.electronicLogId" variant="outline" icon="lucide:file-code" @click="download('xml')">Descargar XML</BaseButton>
            <BaseButton v-if="invoice.electronicLogId && ['ACCEPTED', 'OBSERVED'].includes(invoice.electronicStatus)" variant="outline" icon="lucide:file-check" @click="download('cdr')">Descargar CDR</BaseButton>
            <BaseButton v-if="canWrite && canEmitCpe(invoice)" variant="primary" icon="lucide:send" :loading="emitCpe.isPending.value" @click="doEmit">
              {{ invoice.electronicStatus === 'NONE' ? 'Emitir a SUNAT' : 'Reintentar envío' }}
            </BaseButton>
          </div>
        </div>
      </BaseCard>
    </template>

    <ContabilidadSettlementFormModal
      v-model:open="collectOpen"
      kind="COLLECTION"
      :invoices="settlementOptions"
      :preset-invoice-id="invoice?.id ?? null"
      :saving="createCollection.isPending.value"
      @submit="onCollect"
    />
    <ContabilidadNoteFormModal
      v-model:open="noteOpen"
      side="SALES"
      :note-kind="noteKind"
      :invoices="noteOptions"
      :preset-invoice-id="invoice?.id ?? null"
      :saving="createCredit.isPending.value || createDebit.isPending.value"
      @submit="onNote"
    />
    <ContabilidadCancelDocumentModal
      v-model:open="cancelOpen"
      :title="cancelTarget ? CANCEL_TEXT[cancelTarget.type].title : 'Anular'"
      :document-label="cancelTarget?.label ?? ''"
      :consequence="cancelTarget ? CANCEL_TEXT[cancelTarget.type].consequence : undefined"
      :loading="cancelling"
      @confirm="onCancel"
    />
  </div>
</template>
