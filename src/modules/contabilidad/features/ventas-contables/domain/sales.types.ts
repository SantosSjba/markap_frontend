import { DOCUMENT_STATUS, documentStatusVariant } from '../../../domain/document-rules'
import { TAX_AFFECTATION_LABELS } from '../../../domain/document.types'

export const CONTABILIDAD_SALES_APP_SLUG = 'contabilidad'

export const SALES_STATUS = {
  PENDING: 'PENDING',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
} as const

export const SALES_DOCUMENT_TYPE = {
  FACTURA: 'FACTURA',
  BOLETA: 'BOLETA',
  TICKET: 'TICKET',
  OTRO: 'OTRO',
} as const

export const SALES_TAX_AFFECTATION = {
  TAXABLE: 'TAXABLE',
  EXEMPT: 'EXEMPT',
  NON_TAXABLE: 'NON_TAXABLE',
} as const

export const SALES_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  PARTIAL: 'Parcial',
  PAID: 'Cobrada',
  CANCELLED: 'Anulado',
}

export const SALES_TAX_AFFECTATION_LABELS: Record<string, string> = TAX_AFFECTATION_LABELS

export const SALES_TAX_AFFECTATION_OPTIONS = Object.entries(SALES_TAX_AFFECTATION_LABELS).map(
  ([value, label]) => ({ value, label }),
)

export const SALES_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  ...Object.entries(SALES_STATUS_LABELS).map(([value, label]) => ({ value, label })),
]

export interface ContabilidadCustomerDTO {
  id: string
  /** Tabla 2: 0 otros, 1 DNI, 4 CE, 6 RUC, 7 pasaporte. */
  identityDocType: string
  documentNumber: string
  /** @deprecated igual a documentNumber. */
  ruc: string
  businessName: string
  tradeName: string | null
  address: string | null
  email: string | null
  phone: string | null
  isActive: boolean
  /** Sin recorte: negativo = saldo a favor del cliente. */
  receivableBalance: string
  invoiceCount: number
  createdAt: string
}

export interface ContabilidadSalesInvoiceDTO {
  id: string
  customerId: string
  customerRuc: string
  customerDocType: string
  customerName: string
  periodId: string
  documentType: string
  /** Tabla 10 (01 factura, 03 boleta…). */
  sunatDocumentCode: string
  series: string
  number: string
  fullNumber: string
  issueDate: string
  dueDate: string | null
  taxAffectation: string
  currencyCode: string
  exchangeRate: string | null
  foreignTaxableBase: string | null
  foreignIgvAmount: string | null
  foreignTotalAmount: string | null
  foreignBalanceAmount: string | null
  incomeAccountId: string
  incomeAccountCode: string
  incomeAccountName: string
  taxableBase: string
  /** Tributo 1000 (IGV + IPM). */
  igvAmount: string
  igvPartAmount: string
  ipmAmount: string
  taxRatePercent: string | null
  totalAmount: string
  collectedAmount: string
  creditedAmount: string
  debitedAmount: string
  retentionAmount: string
  detraccionAmount: string
  perceptionAmount: string
  /** Sin recorte: negativo = anticipo / cobrado de más. */
  balanceAmount: string
  status: string
  electronicStatus: string
  electronicLogId: string | null
  notes: string | null
  journalEntryId: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  cancelReason: string | null
  createdAt: string
}

export interface ContabilidadSalesNoteDTO {
  id: string
  customerId: string
  customerRuc: string
  customerName: string
  invoiceId: string | null
  invoiceFullNumber: string | null
  invoiceDocumentType: string | null
  periodId: string
  sunatDocumentCode: string
  series: string
  number: string
  fullNumber: string
  issueDate: string
  taxAffectation: string
  currencyCode: string
  exchangeRate: string | null
  foreignTotalAmount: string | null
  taxableBase: string
  igvAmount: string
  ipmAmount: string
  totalAmount: string
  reason: string | null
  status: string
  journalEntryId: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  cancelReason: string | null
  /** Estado del envío electrónico (null si aún no se emitió el CPE). */
  electronicStatus: string | null
  electronicStatusLabel: string | null
  electronicLogId: string | null
  createdAt: string
}

export type ContabilidadSalesCreditNoteDTO = ContabilidadSalesNoteDTO
export type ContabilidadSalesDebitNoteDTO = ContabilidadSalesNoteDTO

export interface ContabilidadSalesCollectionDTO {
  id: string
  invoiceId: string
  invoiceFullNumber: string
  customerRuc: string
  customerName: string
  periodId: string
  /** Soles aplicados al comprobante (a su TC). */
  amount: string
  /** Moneda de la caja/cuenta que recibió el dinero. */
  currencyCode: string
  foreignAmount: string | null
  exchangeRate: string | null
  /** Soles que ingresaron a caja/banco. */
  cashAmount: string
  appliedForeignAmount: string | null
  /** + ganancia (776), − pérdida (676). */
  fxDifference: string
  collectionDate: string
  description: string
  sourceType: string
  cashBoxId: string | null
  cashBoxCode: string | null
  bankAccountId: string | null
  bankCode: string | null
  treasuryMovementId: string | null
  journalEntryId: string | null
  status: string
  cancelledAt: string | null
  cancelledBy: string | null
  cancelReason: string | null
  createdAt: string
}

export interface CreateCustomerBody {
  identityDocType: string
  documentNumber: string
  businessName: string
  tradeName?: string | null
  address?: string | null
  email?: string | null
  phone?: string | null
}

export interface UpdateCustomerBody {
  businessName?: string
  tradeName?: string | null
  address?: string | null
  email?: string | null
  phone?: string | null
  isActive?: boolean
}

export interface CreateSalesInvoiceBody {
  /** Opcional en boletas (< S/ 700): «Clientes varios». */
  customerId?: string | null
  periodId: string
  documentType: string
  /** Sin serie ni número: correlativo automático de la serie configurada. */
  series?: string | null
  number?: string | null
  issueDate: string
  dueDate?: string | null
  taxAffectation: string
  currencyCode?: string
  exchangeRate?: number | string | null
  foreignTaxableBase?: number | string | null
  incomeAccountId: string
  taxableBase: number | string
  igvAmount?: number | string
  notes?: string | null
}

export interface CreateSalesNoteBody {
  /** Comprobante que modifica (uno solo). */
  invoiceId: string
  periodId: string
  series?: string | null
  number?: string | null
  issueDate: string
  /** En la moneda del comprobante modificado. */
  taxableBase: number | string
  igvAmount?: number | string
  reason?: string | null
}

export type CreateSalesCreditNoteBody = CreateSalesNoteBody
export type CreateSalesDebitNoteBody = CreateSalesNoteBody

export interface CreateSalesCollectionBody {
  invoiceId: string
  periodId: string
  /** En la moneda de la caja/cuenta que recibe. */
  amount: number | string
  exchangeRate?: number | string | null
  collectionDate: string
  description: string
  sourceType: 'CASH' | 'BANK'
  cashBoxId?: string | null
  bankAccountId?: string | null
}

export interface ListSalesInvoicesParams {
  periodId?: string
  customerId?: string
  documentType?: string
  status?: string
  search?: string
}

export interface ListSalesNotesParams {
  periodId?: string
  customerId?: string
  /** Notas que modifican este comprobante. */
  invoiceId?: string
  status?: string
  search?: string
}

export interface ListSalesCollectionsParams {
  periodId?: string
  customerId?: string
  invoiceId?: string
  status?: string
}

export interface ContabilidadSalesInvoicesResponse {
  invoices: ContabilidadSalesInvoiceDTO[]
  statusLabels: Record<string, string>
  taxAffectationLabels: Record<string, string>
  documentTypeLabels: Record<string, string>
  identityDocTypeLabels?: Record<string, string>
}

export function salesStatusVariant(status: string) {
  return documentStatusVariant(status)
}

export function isSalesDocumentCancelled(status: string): boolean {
  return status === DOCUMENT_STATUS.CANCELLED
}

/** Estado del comprobante electrónico (SIMULATED = proveedor de pruebas, sin validez ante SUNAT). */
export const SALES_CPE_STATUS_LABELS: Record<string, string> = {
  NONE: 'Sin emitir',
  DRAFT: 'Borrador',
  SENT: 'Enviado',
  SIMULATED: 'Simulado',
  ACCEPTED: 'Aceptado',
  OBSERVED: 'Con observaciones',
  REJECTED: 'Rechazado',
  VOIDED: 'De baja',
}

export function salesCpeStatusVariant(status: string): 'success' | 'warning' | 'neutral' | 'error' | 'info' {
  if (status === 'ACCEPTED') return 'success'
  if (status === 'OBSERVED' || status === 'SIMULATED' || status === 'DRAFT') return 'warning'
  if (status === 'REJECTED' || status === 'VOIDED') return 'error'
  if (status === 'SENT') return 'info'
  return 'neutral'
}

/** Puede emitirse (o reintentarse) electrónicamente. */
export function canEmitCpe(invoice: { status: string; electronicStatus: string; documentType: string }): boolean {
  return (
    invoice.status !== 'CANCELLED' &&
    (invoice.documentType === 'FACTURA' || invoice.documentType === 'BOLETA') &&
    !['ACCEPTED', 'OBSERVED', 'VOIDED'].includes(invoice.electronicStatus)
  )
}
