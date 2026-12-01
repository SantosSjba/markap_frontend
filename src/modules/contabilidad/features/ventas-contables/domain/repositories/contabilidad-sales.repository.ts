import type { ContabilidadCustomerDTO, ContabilidadSalesCollectionDTO, ContabilidadSalesInvoiceDTO, ContabilidadSalesInvoicesResponse, ContabilidadSalesNoteDTO, CreateCustomerBody, CreateSalesCollectionBody, CreateSalesNoteBody, CreateSalesInvoiceBody, ListSalesCollectionsParams, ListSalesInvoicesParams, ListSalesNotesParams, UpdateCustomerBody } from '../sales.types'
import type { CancelDocumentBody } from '../../../../domain/document.types'

export interface ContabilidadSalesRepository {
  listCustomers(params?: {
    search?: string
    activeOnly?: boolean
  }): Promise<{ customers: ContabilidadCustomerDTO[] }>
  createCustomer(body: CreateCustomerBody): Promise<ContabilidadCustomerDTO>
  updateCustomer(id: string, body: UpdateCustomerBody): Promise<ContabilidadCustomerDTO>

  listInvoices(params?: ListSalesInvoicesParams): Promise<ContabilidadSalesInvoicesResponse>
  getInvoice(id: string): Promise<ContabilidadSalesInvoiceDTO>
  createInvoice(body: CreateSalesInvoiceBody): Promise<ContabilidadSalesInvoiceDTO>
  cancelInvoice(id: string, body?: CancelDocumentBody): Promise<ContabilidadSalesInvoiceDTO>

  listCreditNotes(params?: ListSalesNotesParams): Promise<{ creditNotes: ContabilidadSalesNoteDTO[] }>
  createCreditNote(body: CreateSalesNoteBody): Promise<ContabilidadSalesNoteDTO>
  cancelCreditNote(id: string, body: CancelDocumentBody): Promise<ContabilidadSalesNoteDTO>

  listDebitNotes(params?: ListSalesNotesParams): Promise<{ debitNotes: ContabilidadSalesNoteDTO[] }>
  createDebitNote(body: CreateSalesNoteBody): Promise<ContabilidadSalesNoteDTO>
  cancelDebitNote(id: string, body: CancelDocumentBody): Promise<ContabilidadSalesNoteDTO>

  listCollections(params?: ListSalesCollectionsParams): Promise<{
    collections: ContabilidadSalesCollectionDTO[]
  }>
  createCollection(body: CreateSalesCollectionBody): Promise<ContabilidadSalesCollectionDTO>
  cancelCollection(id: string, body: CancelDocumentBody): Promise<ContabilidadSalesCollectionDTO>
}
