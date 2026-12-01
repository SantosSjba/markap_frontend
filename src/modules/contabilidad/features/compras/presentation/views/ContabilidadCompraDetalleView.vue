<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { formatDateTime, toCalendarDateString } from '@shared/utils/formatters'
import { formatMoney, isForeignCurrency } from '../../../../domain/currency'
import {
  IDENTITY_DOC_TYPE_LABELS,
  balanceKind,
  displayBalance,
  documentTypeLabel,
  formatDocDate,
  isCancelled,
  isOverdue,
} from '../../../../domain/document-rules'
import { DOCUMENT_ACTIVE_STATUS_LABELS } from '../../../../domain/document.types'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import ContabilidadSettlementFormModal, {
  type SettlementSubmit,
} from '../../../../presentation/components/ContabilidadSettlementFormModal.vue'
import ContabilidadNoteFormModal, {
  type NoteSubmit,
} from '../../../../presentation/components/ContabilidadNoteFormModal.vue'
import ContabilidadDocumentJournalCard from '../../../../presentation/components/ContabilidadDocumentJournalCard.vue'
import ContabilidadLinkedTaxesTable from '../../../../presentation/components/ContabilidadLinkedTaxesTable.vue'
import ContabilidadDocumentMovementsTable, {
  type DocumentMovementRow,
} from '../../../../presentation/components/ContabilidadDocumentMovementsTable.vue'
import {
  useCancelLinkedTaxDocument,
  useLinkedTaxDocuments,
} from '../../../../presentation/composables/useContabilidadDocumentSupport'
import { LINKED_TAX_CANCEL_TEXT, linkedTaxLabel } from '../../../../domain/document-rules'
import type { LinkedTaxDocumentKind } from '../../../../domain/document.types'
import {
  PURCHASE_STATUS_LABELS,
  PURCHASE_TAX_AFFECTATION_LABELS,
  purchaseStatusVariant,
  type CancelDocumentBody,
} from '../../domain/purchases.types'
import { pendingDetraccion, purchaseSettlementOption } from '../../domain/purchase-rules'
import {
  useContabilidadCancelPurchaseCreditNote,
  useContabilidadCancelPurchaseDebitNote,
  useContabilidadCancelPurchaseInvoice,
  useContabilidadCancelPurchasePayment,
  useContabilidadCreatePurchaseCreditNote,
  useContabilidadCreatePurchaseDebitNote,
  useContabilidadCreatePurchasePayment,
  useContabilidadPurchaseCreditNotes,
  useContabilidadPurchaseDebitNotes,
  useContabilidadPurchaseInvoice,
  useContabilidadPurchasePayments,
} from '../composables/useContabilidadPurchases'
import { countLabel } from '../../../../domain/plural'
/**
 * Ficha del comprobante de compra: Resumen · Notas · Pagos · Retenciones y detracciones ·
 * Asiento (`?tab=`). Muestra lo que se puede pagar al proveedor (saldo − detracción pendiente).
 */

const { canWrite } = useApplicationAccess('contabilidad')
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))
const today = toCalendarDateString()

const TABS = [
  { id: 'resumen', label: 'Resumen', icon: 'lucide:layout-dashboard' },
  { id: 'notas', label: 'Notas', icon: 'lucide:file-diff' },
  { id: 'pagos', label: 'Pagos', icon: 'lucide:banknote' },
  { id: 'tributos', label: 'Retenciones y detracciones', icon: 'lucide:percent' },
  { id: 'asiento', label: 'Asiento', icon: 'lucide:book-open' },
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

const { data: invoice, isLoading, isError } = useContabilidadPurchaseInvoice(id)
const cancelled = computed(() => !!invoice.value && isCancelled(invoice.value.status))
const kind = computed(() => (invoice.value ? balanceKind(invoice.value.status, invoice.value.balanceAmount) : 'settled'))
const balance = computed(() => (invoice.value ? displayBalance(invoice.value.status, invoice.value.balanceAmount) : null))
const payable = computed(() => (invoice.value ? displayBalance(invoice.value.status, invoice.value.payableToSupplierAmount ?? invoice.value.balanceAmount) : null))
const cur = computed(() => invoice.value?.currencyCode ?? 'PEN')
const foreign = computed(() => isForeignCurrency(cur.value))
const pen = (v: string | number | null | undefined) => formatMoney(v ?? 0, 'PEN')
const detraccionPending = computed(() => (invoice.value ? pendingDetraccion(invoice.value) : 0))

// Notas del comprobante filtradas en el servidor (invoiceId).
const noteParams = computed(() => ({ invoiceId: id.value }))
const { data: creditData, isFetching: loadingCredit } = useContabilidadPurchaseCreditNotes(noteParams)
const { data: debitData, isFetching: loadingDebit } = useContabilidadPurchaseDebitNotes(noteParams)
const paymentParams = computed(() => ({ invoiceId: id.value }))
const { data: paymentsData, isFetching: loadingPayments } = useContabilidadPurchasePayments(paymentParams)

const noteRows = computed<DocumentMovementRow[]>(() => {
  const map = (kind: 'CREDIT' | 'DEBIT', label: string) => (n: NonNullable<typeof creditData.value>['creditNotes'][number]) => ({
    id: n.id,
    kind,
    label,
    number: n.fullNumber,
    date: n.issueDate,
    detail: n.reason,
    amountPen: n.totalAmount,
    foreign: n.foreignTotalAmount ? formatMoney(n.foreignTotalAmount, n.currencyCode) : null,
    status: n.status,
    cancelReason: n.cancelReason,
    journalEntryId: n.journalEntryId,
  })
  return [
    ...(creditData.value?.creditNotes ?? []).map(map('CREDIT', 'Nota de crédito')),
    ...(debitData.value?.debitNotes ?? []).map(map('DEBIT', 'Nota de débito')),
  ]
})
const paymentRows = computed<DocumentMovementRow[]>(() =>
  (paymentsData.value?.payments ?? []).map((p) => ({
    id: p.id,
    kind: 'SETTLEMENT' as const,
    label: p.sourceType === 'BANK' ? `Banco ${p.bankCode ?? ''}`.trim() : `Caja ${p.cashBoxCode ?? ''}`.trim(),
    number: null,
    date: p.paymentDate,
    detail: p.description,
    amountPen: p.amount,
    foreign: p.foreignAmount ? formatMoney(p.foreignAmount, p.currencyCode) : null,
    fxDifference: p.fxDifference,
    status: p.status,
    cancelReason: p.cancelReason,
    journalEntryId: p.journalEntryId,
  })),
)

const linkedRef = computed(() => (invoice.value ? { id: invoice.value.id, side: 'PURCHASE' as const } : null))
const linkedEnabled = computed(() => activeTab.value === 'tributos')
const { rows: linkedRows, query: linkedQuery } = useLinkedTaxDocuments(linkedRef, linkedEnabled)

const goList = () => router.push({ name: 'contabilidad-compras-facturas' })

const settlementOptions = computed(() => (invoice.value ? [purchaseSettlementOption(invoice.value)] : []))
const noteOptions = computed(() =>
  invoice.value
    ? [
        {
          id: invoice.value.id,
          fullNumber: invoice.value.fullNumber,
          partyName: invoice.value.supplierName,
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

const payOpen = ref(false)
const createPayment = useContabilidadCreatePurchasePayment()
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

const noteOpen = ref(false)
const noteKind = ref<'CREDIT' | 'DEBIT'>('CREDIT')
const createCredit = useContabilidadCreatePurchaseCreditNote()
const createDebit = useContabilidadCreatePurchaseDebitNote()
function openNote(k: 'CREDIT' | 'DEBIT') {
  noteKind.value = k
  noteOpen.value = true
}
async function onNote(v: NoteSubmit) {
  try {
    await (noteKind.value === 'CREDIT' ? createCredit : createDebit).mutateAsync({ ...v, series: v.series ?? '', number: v.number ?? '' })
    noteOpen.value = false
  } catch {
    void 0
  }
}

type CancelTarget = {
  type: 'INVOICE' | 'CREDIT' | 'DEBIT' | 'SETTLEMENT' | LinkedTaxDocumentKind
  id: string
  label: string
}
const cancelTarget = ref<CancelTarget | null>(null)
const cancelOpen = ref(false)
const cancelInvoice = useContabilidadCancelPurchaseInvoice()
const cancelCredit = useContabilidadCancelPurchaseCreditNote()
const cancelDebit = useContabilidadCancelPurchaseDebitNote()
const cancelPayment = useContabilidadCancelPurchasePayment()
const cancelLinkedTax = useCancelLinkedTaxDocument()
const cancelling = computed(
  () =>
    cancelInvoice.isPending.value ||
    cancelCredit.isPending.value ||
    cancelDebit.isPending.value ||
    cancelPayment.isPending.value ||
    cancelLinkedTax.isPending.value,
)
const CANCEL_TEXT: Record<CancelTarget['type'], { title: string; consequence: string }> = {
  INVOICE: {
    title: 'Anular comprobante de compra',
    consequence: 'Se revierte el asiento de compra y el comprobante queda «Anulado» sin saldo. Solo es posible sin pagos vigentes.',
  },
  CREDIT: { title: 'Anular nota de crédito', consequence: 'Se revierte su asiento y se restituye el saldo por pagar del comprobante.' },
  DEBIT: { title: 'Anular nota de débito', consequence: 'Se revierte su asiento y se descuenta del saldo por pagar.' },
  SETTLEMENT: {
    title: 'Anular pago',
    consequence: 'Se revierte el asiento, se anula el movimiento de caja/banco y el saldo del comprobante vuelve a quedar pendiente.',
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
    else if (t.type === 'SETTLEMENT') await cancelPayment.mutateAsync({ id: t.id, body })
    else await cancelLinkedTax.mutateAsync({ kind: t.type, id: t.id, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}

const breakdown = computed(() => {
  const i = invoice.value
  if (!i) return []
  const n = (v: string | null | undefined) => Number(v ?? 0)
  return [
    { label: 'Total del comprobante', value: n(i.totalAmount), sign: '', help: '' },
    { label: 'Notas de débito', value: n(i.debitedAmount), sign: '+', help: '' },
    { label: 'Percepción sufrida', value: n(i.perceptionAmount), sign: '+', help: 'Percepción de IGV que cobró el proveedor (agente de percepción); se paga junto con el comprobante y reduce el IGV por pagar.' },
    { label: 'Notas de crédito', value: n(i.creditedAmount), sign: '−', help: '' },
    { label: 'Pagos', value: n(i.paidAmount), sign: '−', help: '' },
    { label: 'Retención practicada', value: n(i.retentionAmount), sign: '−', help: 'IGV 3% (si la empresa es agente de retención) o renta de 4ta 8% en recibos por honorarios. Se declara y paga a SUNAT.' },
    { label: 'Detracción depositada', value: n(i.detraccionPaidAmount), sign: '−', help: 'Depositada en la cuenta del proveedor en el Banco de la Nación.' },
  ].filter((r) => r.sign === '' || r.value !== 0)
})
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      :title="invoice ? invoice.fullNumber : 'Comprobante de compra'"
      :subtitle="invoice ? `${documentTypeLabel(invoice.documentType)} · ${invoice.supplierName}` : undefined"
      back
      @back="goList"
    >
      <template #badges>
        <Badge v-if="invoice" :variant="purchaseStatusVariant(invoice.status)">{{ PURCHASE_STATUS_LABELS[invoice.status] ?? invoice.status }}</Badge>
      </template>
      <template #actions>
        <div v-if="invoice && canWrite && !cancelled" class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton v-if="invoice.status === 'PENDING'" variant="outline" icon="lucide:circle-x" class="flex-1 sm:flex-none" @click="askCancel({ type: 'INVOICE', id: invoice.id, label: `${invoice.fullNumber} · ${invoice.supplierName}` })">
            Anular
          </BaseButton>
          <BaseButton variant="outline" icon="lucide:file-minus" class="flex-1 sm:flex-none" @click="openNote('CREDIT')">Nota de crédito</BaseButton>
          <BaseButton v-if="(payable ?? 0) > 0.004" variant="primary" icon="lucide:banknote" class="flex-1 sm:flex-none" @click="payOpen = true">Registrar pago</BaseButton>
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
      <BaseAlert v-else-if="detraccionPending > 0" type="warning" title="Detracción por depositar">
        {{ pen(detraccionPending) }} deben depositarse en la cuenta del proveedor en el Banco de la Nación (Tributos → Detracciones). No se incluyen en lo que se paga al proveedor.
      </BaseAlert>

      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatsCard compact title="Total" :value="foreign && invoice.foreignTotalAmount ? formatMoney(invoice.foreignTotalAmount, cur) : pen(invoice.totalAmount)" :subtitle="foreign ? `${pen(invoice.totalAmount)} al TC ${invoice.exchangeRate}` : invoice.hasIgvCredit ? 'con crédito fiscal' : 'sin crédito fiscal'">
          <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Pagado" help="Pagos vigentes aplicados al comprobante, en soles a su tipo de cambio." :value="pen(invoice.paidAmount)" :subtitle="countLabel(paymentRows.filter((p) => p.status !== 'CANCELLED').length, 'pago', 'pagos')">
          <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Por pagar al proveedor"
          help="Saldo menos la detracción pendiente de depositar. Negativo = pagado de más (saldo a favor). Anulado: «—»."
          :value="payable === null ? '—' : pen(payable)"
          :subtitle="cancelled ? 'Anulado' : kind === 'advance' ? 'saldo a favor' : `saldo ${balance === null ? '—' : pen(balance)}`"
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
          <FormSectionCard title="Importes" subtitle="Del total del comprobante a lo que se paga al proveedor">
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Base imponible</dt><dd class="tabular-nums">{{ pen(invoice.taxableBase) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">IGV</dt><dd class="tabular-nums">{{ pen(invoice.igvPartAmount) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">IPM</dt><dd class="tabular-nums">{{ pen(invoice.ipmAmount) }}</dd></div>
              <div v-for="r in breakdown" :key="r.label" class="flex justify-between gap-3" :class="r.sign === '' ? 'border-t border-gray-100 pt-2 font-medium dark:border-gray-800' : ''">
                <dt class="flex items-center gap-1 text-gray-500">
                  {{ r.sign }} {{ r.label }}
                  <HelpTooltip v-if="r.help" :size="13" width="w-64" :text="r.help" />
                </dt>
                <dd class="tabular-nums">{{ pen(r.value) }}</dd>
              </div>
              <div class="flex justify-between gap-3 border-t border-gray-100 pt-2 font-medium dark:border-gray-800">
                <dt>Saldo</dt>
                <dd class="tabular-nums">{{ balance === null ? '—' : pen(balance) }}</dd>
              </div>
              <div v-if="detraccionPending > 0" class="flex justify-between gap-3">
                <dt class="text-gray-500">− Detracción por depositar</dt>
                <dd class="tabular-nums">{{ pen(detraccionPending) }}</dd>
              </div>
              <div class="flex justify-between gap-3 border-t border-gray-100 pt-2 text-base font-semibold dark:border-gray-800">
                <dt>Por pagar al proveedor</dt>
                <dd class="tabular-nums" :class="kind === 'advance' ? 'text-blue-light-600' : ''">{{ payable === null ? '—' : pen(payable) }}</dd>
              </div>
            </dl>
          </FormSectionCard>
          <FormSectionCard title="Datos del comprobante">
            <dl class="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Tipo</dt><dd class="text-right">{{ documentTypeLabel(invoice.documentType) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Emisión</dt><dd>{{ formatDocDate(invoice.issueDate) }}</dd></div>
              <div class="flex justify-between gap-3">
                <dt class="flex items-center gap-1 text-gray-500">Registro <HelpTooltip :size="13" width="w-64" text="Fecha de anotación en el registro de compras; define el periodo contable." /></dt>
                <dd>{{ formatDocDate(invoice.accountingDate ?? invoice.issueDate) }}</dd>
              </div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Proveedor</dt><dd class="text-right">{{ invoice.supplierName }}</dd></div>
              <div class="flex justify-between gap-3">
                <dt class="text-gray-500">{{ IDENTITY_DOC_TYPE_LABELS[invoice.supplierDocType] ?? 'Documento' }}</dt>
                <dd class="font-mono whitespace-nowrap">{{ invoice.supplierRuc }}</dd>
              </div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Moneda</dt><dd>{{ cur }}{{ foreign ? ` · TC ${invoice.exchangeRate}` : '' }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Afectación</dt><dd>{{ PURCHASE_TAX_AFFECTATION_LABELS[invoice.taxAffectation] ?? invoice.taxAffectation }}</dd></div>
              <div class="flex justify-between gap-3">
                <dt class="flex items-center gap-1 text-gray-500">Crédito fiscal <HelpTooltip :size="13" width="w-64" text="Solo las facturas dan derecho a crédito fiscal. En boletas, tickets y recibos por honorarios el IGV va al costo." /></dt>
                <dd>{{ invoice.hasIgvCredit ? 'Sí' : 'No' }}</dd>
              </div>
              <div class="flex justify-between gap-3 sm:col-span-2"><dt class="text-gray-500">Cuenta de gasto</dt><dd class="text-right">{{ invoice.expenseAccountCode }} — {{ invoice.expenseAccountName }}</dd></div>
              <div v-if="invoice.notes" class="sm:col-span-2"><dt class="text-gray-500">Notas</dt><dd class="mt-1 whitespace-pre-line">{{ invoice.notes }}</dd></div>
            </dl>
          </FormSectionCard>
        </div>
        <FormSectionCard title="Seguimiento" class="xl:sticky xl:top-24">
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-gray-500">Registrado</dt><dd>{{ formatDateTime(invoice.createdAt) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-gray-500">Detracción</dt><dd class="tabular-nums">{{ Number(invoice.detraccionAmount) ? pen(invoice.detraccionAmount) : '—' }}</dd></div>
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

      <div v-else-if="activeTab === 'pagos'" class="space-y-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Pagado <strong>{{ pen(invoice.paidAmount) }}</strong> · por pagar al proveedor <strong>{{ payable === null ? '—' : pen(payable) }}</strong>
          </p>
          <BaseButton v-if="canWrite && (payable ?? 0) > 0.004" variant="primary" icon="lucide:plus" class="w-full sm:w-auto" @click="payOpen = true">Registrar pago</BaseButton>
        </div>
        <ContabilidadDocumentMovementsTable
          :rows="paymentRows"
          :loading="loadingPayments"
          number-label="Medio"
          empty-text="Aún no hay pagos."
          :status-labels="DOCUMENT_ACTIVE_STATUS_LABELS"
          :can-cancel="canWrite"
          show-fx
          @cancel="(r) => askCancel({ type: 'SETTLEMENT', id: r.id, label: `Pago del ${formatDocDate(r.date)} · ${pen(r.amountPen)}` })"
        />
      </div>

      <div v-else-if="activeTab === 'tributos'" class="space-y-4">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatsCard compact title="Detracción" help="Detracción vinculada al comprobante; debajo, lo que falta depositar." :value="pen(invoice.detraccionAmount)" :subtitle="detraccionPending > 0 ? `${pen(detraccionPending)} por depositar` : Number(invoice.detraccionAmount) ? 'depositada' : 'no aplica'" />
          <StatsCard compact title="Retención" help="Retención practicada: IGV 3% (agente de retención) o renta de 4ta 8% (recibos por honorarios)." :value="pen(invoice.retentionAmount)" />
          <StatsCard compact title="Percepción" help="Percepción de IGV sufrida (cobrada por el proveedor agente de percepción)." :value="pen(invoice.perceptionAmount)" />
        </div>
        <ContabilidadLinkedTaxesTable
          :rows="linkedRows"
          :loading="linkedQuery.isFetching.value"
          :can-cancel="canWrite"
          @cancel="(r) => askCancel({ type: r.kind, id: r.id, label: linkedTaxLabel(r) })"
        />
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Se registran en
          <RouterLink :to="{ name: 'contabilidad-tributos-detracciones' }" class="text-brand-500 hover:underline">Detracciones</RouterLink>,
          <RouterLink :to="{ name: 'contabilidad-tributos-retenciones' }" class="text-brand-500 hover:underline">Retenciones</RouterLink> y
          <RouterLink :to="{ name: 'contabilidad-tributos-percepciones' }" class="text-brand-500 hover:underline">Percepciones</RouterLink>, vinculadas a este comprobante.
        </p>
      </div>

      <ContabilidadDocumentJournalCard v-else :journal-entry-id="invoice.journalEntryId" />
    </template>

    <ContabilidadSettlementFormModal
      v-model:open="payOpen"
      kind="PAYMENT"
      :invoices="settlementOptions"
      :preset-invoice-id="invoice?.id ?? null"
      :saving="createPayment.isPending.value"
      @submit="onPay"
    />
    <ContabilidadNoteFormModal
      v-model:open="noteOpen"
      side="PURCHASE"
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
