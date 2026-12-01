import { contabilidadPurchasesRepositoryKey as purchasesRepositoryKey } from '../../application/ports/contabilidad-purchases.port'
import { useService } from '@shared/presentation/di/services'
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import type {
  CancelDocumentBody,
  CreatePurchaseInvoiceBody,
  CreatePurchaseNoteBody,
  CreatePurchasePaymentBody,
  CreateSupplierBody,
  ListPurchaseInvoicesParams,
  ListPurchaseNotesParams,
  ListPurchasePaymentsParams,
  ListSuppliersParams,
  UpdateSupplierBody,
} from '../../domain/purchases.types'

export const contabilidadPurchasesKeys = {
  root: ['contabilidad-purchases'] as const,
  suppliers: (params: ListSuppliersParams) => [...contabilidadPurchasesKeys.root, 'suppliers', params] as const,
  invoices: (params: ListPurchaseInvoicesParams) => [...contabilidadPurchasesKeys.root, 'invoices', params] as const,
  invoice: (id: string) => [...contabilidadPurchasesKeys.root, 'invoice', id] as const,
  creditNotes: (params: ListPurchaseNotesParams) => [...contabilidadPurchasesKeys.root, 'credit-notes', params] as const,
  debitNotes: (params: ListPurchaseNotesParams) => [...contabilidadPurchasesKeys.root, 'debit-notes', params] as const,
  payments: (params: ListPurchasePaymentsParams) => [...contabilidadPurchasesKeys.root, 'payments', params] as const,
}

export function invalidateContabilidadPurchasesCache(qc: QueryClient) {
  return invalidateModuleQueries(qc, 'contabilidad')
}

function usePurchasesMutation<TVars, TResult>(
  fn: (vars: TVars) => Promise<TResult>,
  success: string,
  failure = 'No se pudo registrar',
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await invalidateContabilidadPurchasesCache(qc)
      void markapAlert.toast.success(success)
    },
    onError: (e) => void markapAlert.toast.error(failure, getApiErrorMessage(e)),
  })
}

// ── Proveedores ──
export function useContabilidadSuppliers(params: Ref<ListSuppliersParams>) {
  const repo = useService(purchasesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPurchasesKeys.suppliers(params.value)),
    queryFn: () => repo.listSuppliers(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadCreateSupplier() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation((body: CreateSupplierBody) => repo.createSupplier(body), 'Proveedor registrado')
}

export function useContabilidadUpdateSupplier() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation(
    ({ id, body }: { id: string; body: UpdateSupplierBody }) => repo.updateSupplier(id, body),
    'Proveedor actualizado',
    'No se pudo actualizar',
  )
}

// ── Comprobantes ──
export function useContabilidadPurchaseInvoices(params: Ref<ListPurchaseInvoicesParams>) {
  const repo = useService(purchasesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPurchasesKeys.invoices(params.value)),
    queryFn: () => repo.listInvoices(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadPurchaseInvoice(id: Ref<string>) {
  const repo = useService(purchasesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPurchasesKeys.invoice(id.value)),
    queryFn: () => repo.getInvoice(id.value),
    enabled: computed(() => !!id.value),
    staleTime: 5_000,
  })
}

export function useContabilidadCreatePurchaseInvoice() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation((body: CreatePurchaseInvoiceBody) => repo.createInvoice(body), 'Compra registrada con su asiento')
}

export function useContabilidadCancelPurchaseInvoice() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelInvoice(id, body),
    'Comprobante anulado',
    'No se pudo anular',
  )
}

// ── Notas ──
export function useContabilidadPurchaseCreditNotes(params: Ref<ListPurchaseNotesParams>) {
  const repo = useService(purchasesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPurchasesKeys.creditNotes(params.value)),
    queryFn: () => repo.listCreditNotes(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadPurchaseDebitNotes(params: Ref<ListPurchaseNotesParams>) {
  const repo = useService(purchasesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPurchasesKeys.debitNotes(params.value)),
    queryFn: () => repo.listDebitNotes(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadCreatePurchaseCreditNote() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation((body: CreatePurchaseNoteBody) => repo.createCreditNote(body), 'Nota de crédito registrada')
}

export function useContabilidadCreatePurchaseDebitNote() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation((body: CreatePurchaseNoteBody) => repo.createDebitNote(body), 'Nota de débito registrada')
}

export function useContabilidadCancelPurchaseCreditNote() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelCreditNote(id, body),
    'Nota de crédito anulada',
    'No se pudo anular',
  )
}

export function useContabilidadCancelPurchaseDebitNote() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelDebitNote(id, body),
    'Nota de débito anulada',
    'No se pudo anular',
  )
}

// ── Pagos ──
export function useContabilidadPurchasePayments(params: Ref<ListPurchasePaymentsParams>) {
  const repo = useService(purchasesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPurchasesKeys.payments(params.value)),
    queryFn: () => repo.listPayments(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadCreatePurchasePayment() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation((body: CreatePurchasePaymentBody) => repo.createPayment(body), 'Pago registrado')
}

export function useContabilidadCancelPurchasePayment() {
  const repo = useService(purchasesRepositoryKey)
  return usePurchasesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelPayment(id, body),
    'Pago anulado',
    'No se pudo anular',
  )
}
