import type {
  CancelDocumentBody,
  ContabilidadPurchaseInvoiceDTO,
  ContabilidadPurchaseInvoicesResponse,
  ContabilidadPurchaseNoteDTO,
  ContabilidadPurchasePaymentDTO,
  ContabilidadSupplierDTO,
  CreatePurchaseInvoiceBody,
  CreatePurchaseNoteBody,
  CreatePurchasePaymentBody,
  CreateSupplierBody,
  ListPurchaseInvoicesParams,
  ListPurchaseNotesParams,
  ListPurchasePaymentsParams,
  ListSuppliersParams,
  UpdateSupplierBody,
} from '../purchases.types'

export interface ContabilidadPurchasesRepository {
  listSuppliers(params?: ListSuppliersParams): Promise<{ suppliers: ContabilidadSupplierDTO[] }>
  createSupplier(body: CreateSupplierBody): Promise<ContabilidadSupplierDTO>
  updateSupplier(id: string, body: UpdateSupplierBody): Promise<ContabilidadSupplierDTO>

  listInvoices(params?: ListPurchaseInvoicesParams): Promise<ContabilidadPurchaseInvoicesResponse>
  getInvoice(id: string): Promise<ContabilidadPurchaseInvoiceDTO>
  createInvoice(body: CreatePurchaseInvoiceBody): Promise<ContabilidadPurchaseInvoiceDTO>
  cancelInvoice(id: string, body?: CancelDocumentBody): Promise<ContabilidadPurchaseInvoiceDTO>

  listCreditNotes(params?: ListPurchaseNotesParams): Promise<{ creditNotes: ContabilidadPurchaseNoteDTO[] }>
  createCreditNote(body: CreatePurchaseNoteBody): Promise<ContabilidadPurchaseNoteDTO>
  cancelCreditNote(id: string, body: CancelDocumentBody): Promise<ContabilidadPurchaseNoteDTO>

  listDebitNotes(params?: ListPurchaseNotesParams): Promise<{ debitNotes: ContabilidadPurchaseNoteDTO[] }>
  createDebitNote(body: CreatePurchaseNoteBody): Promise<ContabilidadPurchaseNoteDTO>
  cancelDebitNote(id: string, body: CancelDocumentBody): Promise<ContabilidadPurchaseNoteDTO>

  listPayments(params?: ListPurchasePaymentsParams): Promise<{ payments: ContabilidadPurchasePaymentDTO[] }>
  createPayment(body: CreatePurchasePaymentBody): Promise<ContabilidadPurchasePaymentDTO>
  cancelPayment(id: string, body: CancelDocumentBody): Promise<ContabilidadPurchasePaymentDTO>
}
