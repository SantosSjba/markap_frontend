import { contabilidadSalesRepositoryKey as salesRepositoryKey } from '../../application/ports/contabilidad-sales.port'
import { useService } from '@shared/presentation/di/services'
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import type { CreateCustomerBody, CreateSalesCollectionBody, CreateSalesNoteBody, CreateSalesInvoiceBody, ListSalesCollectionsParams, ListSalesInvoicesParams, ListSalesNotesParams, UpdateCustomerBody } from '../../domain/sales.types'
import type { CancelDocumentBody } from '../../../../domain/document.types'

export const contabilidadSalesKeys = {
  root: ['contabilidad-sales'] as const,
  customers: (params: Record<string, unknown>) =>
    [...contabilidadSalesKeys.root, 'customers', params] as const,
  invoices: (params: ListSalesInvoicesParams) =>
    [...contabilidadSalesKeys.root, 'invoices', params] as const,
  invoice: (id: string) => [...contabilidadSalesKeys.root, 'invoice', id] as const,
  creditNotes: (params: ListSalesNotesParams) =>
    [...contabilidadSalesKeys.root, 'credit-notes', params] as const,
  debitNotes: (params: ListSalesNotesParams) =>
    [...contabilidadSalesKeys.root, 'debit-notes', params] as const,
  collections: (params: ListSalesCollectionsParams) =>
    [...contabilidadSalesKeys.root, 'collections', params] as const,
}

export function invalidateContabilidadSalesCache(qc: QueryClient) {
  return invalidateModuleQueries(qc, 'contabilidad')
}

/** Mutación estándar: refresca el módulo y avisa (éxito / error del backend). */
function useSalesMutation<TVars, TResult>(
  fn: (vars: TVars) => Promise<TResult>,
  success: string,
  failure = 'No se pudo registrar',
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await invalidateContabilidadSalesCache(qc)
      void markapAlert.toast.success(success)
    },
    onError: (e) => void markapAlert.toast.error(failure, getApiErrorMessage(e)),
  })
}

// ── Clientes ────────────────────────────────────────────────────────────────

export function useContabilidadCustomers(params: Ref<{ search?: string; activeOnly?: boolean }>) {
  const repo = useService(salesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadSalesKeys.customers(params.value)),
    queryFn: () => repo.listCustomers(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadCreateCustomer() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation((body: CreateCustomerBody) => repo.createCustomer(body), 'Cliente registrado')
}

export function useContabilidadUpdateCustomer() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation(
    ({ id, body }: { id: string; body: UpdateCustomerBody }) => repo.updateCustomer(id, body),
    'Cliente actualizado',
    'No se pudo actualizar',
  )
}

// ── Comprobantes ────────────────────────────────────────────────────────────

export function useContabilidadSalesInvoices(params: Ref<ListSalesInvoicesParams>) {
  const repo = useService(salesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadSalesKeys.invoices(params.value)),
    queryFn: () => repo.listInvoices(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadSalesInvoice(id: Ref<string>) {
  const repo = useService(salesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadSalesKeys.invoice(id.value)),
    queryFn: () => repo.getInvoice(id.value),
    enabled: computed(() => !!id.value),
    staleTime: 5_000,
  })
}

export function useContabilidadCreateSalesInvoice() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation(
    (body: CreateSalesInvoiceBody) => repo.createInvoice(body),
    'Comprobante registrado con su asiento',
  )
}

export function useContabilidadCancelSalesInvoice() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelInvoice(id, body),
    'Comprobante anulado',
    'No se pudo anular',
  )
}

// ── Notas de crédito / débito ───────────────────────────────────────────────

export function useContabilidadSalesCreditNotes(params: Ref<ListSalesNotesParams>) {
  const repo = useService(salesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadSalesKeys.creditNotes(params.value)),
    queryFn: () => repo.listCreditNotes(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadSalesDebitNotes(params: Ref<ListSalesNotesParams>) {
  const repo = useService(salesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadSalesKeys.debitNotes(params.value)),
    queryFn: () => repo.listDebitNotes(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadCreateSalesCreditNote() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation((body: CreateSalesNoteBody) => repo.createCreditNote(body), 'Nota de crédito registrada')
}

export function useContabilidadCreateSalesDebitNote() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation((body: CreateSalesNoteBody) => repo.createDebitNote(body), 'Nota de débito registrada')
}

export function useContabilidadCancelSalesCreditNote() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelCreditNote(id, body),
    'Nota de crédito anulada',
    'No se pudo anular',
  )
}

export function useContabilidadCancelSalesDebitNote() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelDebitNote(id, body),
    'Nota de débito anulada',
    'No se pudo anular',
  )
}

// ── Cobros ──────────────────────────────────────────────────────────────────

export function useContabilidadSalesCollections(params: Ref<ListSalesCollectionsParams>) {
  const repo = useService(salesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadSalesKeys.collections(params.value)),
    queryFn: () => repo.listCollections(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadCreateSalesCollection() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation((body: CreateSalesCollectionBody) => repo.createCollection(body), 'Cobro registrado')
}

export function useContabilidadCancelSalesCollection() {
  const repo = useService(salesRepositoryKey)
  return useSalesMutation(
    ({ id, body }: { id: string; body: CancelDocumentBody }) => repo.cancelCollection(id, body),
    'Cobro anulado',
    'No se pudo anular',
  )
}
