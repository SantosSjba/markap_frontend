import { DOCUMENT_TYPE_SUNAT_CODE, documentStatusVariant } from '../../../domain/document-rules'
import type { CancelDocumentBody } from '../../../domain/document.types'

export type { CancelDocumentBody }

export const CONTABILIDAD_PURCHASES_APP_SLUG = 'contabilidad'

export const PURCHASE_STATUS = {
  PENDING: 'PENDING',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
} as const

export const PURCHASE_TAX_AFFECTATION = {
  TAXABLE: 'TAXABLE',
  EXEMPT: 'EXEMPT',
  NON_TAXABLE: 'NON_TAXABLE',
} as const

export const PURCHASE_DOCUMENT_TYPE = {
  FACTURA: 'FACTURA',
  BOLETA: 'BOLETA',
  RECIBO_HONORARIOS: 'RECIBO_HONORARIOS',
  TICKET: 'TICKET',
  SERVICIOS_PUBLICOS: 'SERVICIOS_PUBLICOS',
  OTRO: 'OTRO',
} as const

export const PURCHASE_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  PARTIAL: 'Parcial',
  PAID: 'Pagada',
  CANCELLED: 'Anulado',
}

export const PURCHASE_TAX_AFFECTATION_LABELS: Record<string, string> = {
  TAXABLE: 'Gravada',
  EXEMPT: 'Exonerada',
  NON_TAXABLE: 'Inafecta',
}

/** Tabla 10: 01 factura, 02 recibo por honorarios, 03 boleta, 12 ticket, 14 servicios públicos, 00 otros. */
export const PURCHASE_DOCUMENT_TYPE_LABELS: Record<string, string> = {
  FACTURA: 'Factura',
  RECIBO_HONORARIOS: 'Recibo por honorarios',
  BOLETA: 'Boleta de venta',
  TICKET: 'Ticket',
  SERVICIOS_PUBLICOS: 'Recibo de servicios públicos',
  OTRO: 'Otro',
}

export const PURCHASE_DOCUMENT_TYPE_OPTIONS = Object.entries(PURCHASE_DOCUMENT_TYPE_LABELS).map(
  ([value, label]) => ({ value, label: `${DOCUMENT_TYPE_SUNAT_CODE[value] ?? '00'} · ${label}` }),
)

export const PURCHASE_DOCUMENT_TYPE_FILTER_OPTIONS = [
  { value: '', label: 'Todos los tipos' },
  ...PURCHASE_DOCUMENT_TYPE_OPTIONS,
]

export const PURCHASE_TAX_AFFECTATION_OPTIONS = Object.entries(PURCHASE_TAX_AFFECTATION_LABELS).map(
  ([value, label]) => ({ value, label }),
)

export const PURCHASE_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  ...Object.entries(PURCHASE_STATUS_LABELS).map(([value, label]) => ({ value, label })),
]

export interface ContabilidadSupplierDTO {
  id: string
  /** Tabla 2: 0 otros, 1 DNI, 4 CE, 6 RUC, 7 pasaporte. */
  identityDocType: string
  documentNumber: string
  /** @deprecated igual a documentNumber. */
  ruc: string
  businessName: string
  countryCode: string
  isNonDomiciled: boolean
  tradeName: string | null
  address: string | null
  email: string | null
  phone: string | null
  isActive: boolean
  /** Sin recorte: negativo = saldo a favor (pagos en exceso / NC). */
  payableBalance: string
  invoiceCount: number
  createdAt: string
}

export const SUPPLIER_COUNTRY_OPTIONS = [
  { value: 'PE', label: 'PE — Perú' },
  { value: 'US', label: 'US — Estados Unidos' },
  { value: 'EC', label: 'EC — Ecuador' },
  { value: 'CO', label: 'CO — Colombia' },
  { value: 'CL', label: 'CL — Chile' },
  { value: 'BO', label: 'BO — Bolivia' },
  { value: 'AR', label: 'AR — Argentina' },
  { value: 'MX', label: 'MX — México' },
  { value: 'ES', label: 'ES — España' },
  { value: 'OT', label: 'OT — Otro' },
] as const

export interface ContabilidadPurchaseInvoiceDTO {
  id: string
  supplierId: string
  supplierRuc: string
  supplierDocType: string
  supplierName: string
  periodId: string
  documentType: string
  sunatDocumentCode: string
  series: string
  number: string
  fullNumber: string
  issueDate: string
  /** Fecha de anotación en el registro de compras (periodo contable). */
  accountingDate: string
  dueDate: string | null
  taxAffectation: string
  currencyCode: string
  exchangeRate: string | null
  foreignTaxableBase: string | null
  foreignIgvAmount: string | null
  foreignTotalAmount: string | null
  foreignBalanceAmount: string | null
  expenseAccountId: string
  expenseAccountCode: string
  expenseAccountName: string
  taxableBase: string
  /** Tributo 1000 (IGV + IPM). */
  igvAmount: string
  igvPartAmount: string
  ipmAmount: string
  taxRatePercent: string | null
  /** false en boletas, recibos por honorarios y tickets (el IGV va al costo). */
  hasIgvCredit: boolean
  totalAmount: string
  /** Detracción vinculada (se crea en Tributos). */
  detraccionAmount: string
  detraccionPaidAmount: string
  paidAmount: string
  creditedAmount: string
  debitedAmount: string
  /** Retenciones practicadas (IGV 3% o renta de 4ta 8%). */
  retentionAmount: string
  perceptionAmount: string
  /** Sin recorte: negativo = pagado de más. */
  balanceAmount: string
  /** Saldo − detracción pendiente de depositar. */
  payableToSupplierAmount: string
  payableAccountCode: string
  status: string
  notes: string | null
  journalEntryId: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  cancelReason: string | null
  createdAt: string
}

export interface ContabilidadPurchaseNoteDTO {
  id: string
  supplierId: string
  supplierRuc: string
  supplierName: string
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
  createdAt: string
}

export type ContabilidadPurchaseCreditNoteDTO = ContabilidadPurchaseNoteDTO
export type ContabilidadPurchaseDebitNoteDTO = ContabilidadPurchaseNoteDTO

export interface ContabilidadPurchasePaymentDTO {
  id: string
  invoiceId: string
  invoiceFullNumber: string
  supplierRuc: string
  supplierName: string
  periodId: string
  /** Soles aplicados al comprobante (a su TC). */
  amount: string
  /** Moneda de la caja/cuenta desde la que se pagó. */
  currencyCode: string
  foreignAmount: string | null
  exchangeRate: string | null
  /** Soles que salieron de caja/banco. */
  cashAmount: string
  appliedForeignAmount: string | null
  /** + ganancia (776), − pérdida (676). */
  fxDifference: string
  paymentDate: string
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

export interface CreateSupplierBody {
  identityDocType: string
  documentNumber: string
  businessName: string
  countryCode?: string
  isNonDomiciled?: boolean
  tradeName?: string | null
  address?: string | null
  email?: string | null
  phone?: string | null
}

export interface UpdateSupplierBody {
  businessName?: string
  countryCode?: string
  isNonDomiciled?: boolean
  tradeName?: string | null
  address?: string | null
  email?: string | null
  phone?: string | null
  isActive?: boolean
}

/** No incluye `detraccionAmount`: la detracción se registra en Tributos (el backend responde 400). */
export interface CreatePurchaseInvoiceBody {
  supplierId: string
  /** Periodo de registro (contiene accountingDate). */
  periodId: string
  documentType: string
  /** Serie y número del proveedor. */
  series: string
  number: string
  issueDate: string
  /** Fecha de anotación (por defecto la emisión; hasta 12 periodos después). */
  accountingDate?: string | null
  dueDate?: string | null
  taxAffectation: string
  currencyCode?: string
  exchangeRate?: number | string | null
  foreignTaxableBase?: number | string | null
  expenseAccountId: string
  taxableBase: number | string
  igvAmount?: number | string
  /** Recibo por honorarios con suspensión de retenciones de 4ta (formulario 1609). */
  renta4taSuspended?: boolean
  notes?: string | null
}

export interface CreatePurchaseNoteBody {
  /** Comprobante que modifica (uno solo). */
  invoiceId: string
  periodId: string
  /** Serie y número del proveedor. */
  series: string
  number: string
  issueDate: string
  /** En la moneda del comprobante modificado. */
  taxableBase: number | string
  igvAmount?: number | string
  reason?: string | null
}

export type CreatePurchaseCreditNoteBody = CreatePurchaseNoteBody
export type CreatePurchaseDebitNoteBody = CreatePurchaseNoteBody

export interface CreatePurchasePaymentBody {
  invoiceId: string
  periodId: string
  /** En la moneda de la caja/cuenta que paga. */
  amount: number | string
  exchangeRate?: number | string | null
  paymentDate: string
  description: string
  sourceType: 'CASH' | 'BANK'
  cashBoxId?: string | null
  bankAccountId?: string | null
}

export interface ListPurchaseInvoicesParams {
  periodId?: string
  supplierId?: string
  status?: string
  documentType?: string
  search?: string
}

export interface ListPurchaseNotesParams {
  periodId?: string
  supplierId?: string
  /** Notas que modifican este comprobante. */
  invoiceId?: string
  status?: string
  search?: string
}

export interface ListPurchasePaymentsParams {
  periodId?: string
  supplierId?: string
  invoiceId?: string
  status?: string
}

export interface ListSuppliersParams {
  search?: string
  activeOnly?: boolean
}

export interface ContabilidadPurchaseInvoicesResponse {
  invoices: ContabilidadPurchaseInvoiceDTO[]
  statusLabels: Record<string, string>
  taxAffectationLabels: Record<string, string>
  documentTypeLabels: Record<string, string>
  identityDocTypeLabels?: Record<string, string>
}

export function purchaseStatusVariant(status: string) {
  return documentStatusVariant(status)
}
