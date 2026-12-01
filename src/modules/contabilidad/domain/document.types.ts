/**
 * Tipos compartidos por los comprobantes de Contabilidad (ventas, compras y tesorería):
 * anulación, estados vigente/anulado, afectación, lecturas auxiliares (parámetros,
 * tipo de cambio, series, asiento) y tributos vinculados a un comprobante.
 */

export const CONTABILIDAD_DOCUMENTS_APP_SLUG = 'contabilidad'

/** Notas, cobros, pagos y movimientos: vigente o anulado. */
export const DOCUMENT_ACTIVE_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Vigente',
  CANCELLED: 'Anulado',
}

export const ACTIVE_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'ACTIVE', label: 'Vigentes' },
  { value: 'CANCELLED', label: 'Anulados' },
]

/** Afectación al IGV (catálogo 07 agrupado). */
export const TAX_AFFECTATION_LABELS: Record<string, string> = {
  TAXABLE: 'Gravada',
  EXEMPT: 'Exonerada',
  NON_TAXABLE: 'Inafecta',
}

export interface CancelDocumentBody {
  reason: string
  reversalDate?: string | null
}

export interface ContabilidadTaxParametersResponse {
  params: {
    date: string
    year: number
    uit: number
    igv: { igvPercent: number; ipmPercent: number; totalPercent: number; rateKind: string; isCustom: boolean }
    standardIgv: { igvPercent: number; ipmPercent: number; totalPercent: number }
  }
  igvRateMode: string
  igvRateModeLabels?: Record<string, string>
}

export type ExchangeRateNature = 'SALE' | 'COLLECTION' | 'PURCHASE' | 'PAYMENT' | 'ASSET' | 'LIABILITY'

export interface ResolvedExchangeRateDTO {
  currencyCode: string
  requestedDate: string
  rateDate: string
  isFallback: boolean
  buyRate: string
  sellRate: string
  side: 'BUY' | 'SELL'
  sideLabel: string
  rate: string
}

/** Serie SUNAT configurada (GET contabilidad-config/document-series). */
export interface DocumentSeriesDTO {
  seriesKey: string
  /** Nombre visible («Factura de venta»…). */
  label: string
  sunatSeries: string
  lastNumber: number
  padLength: number
  isActive: boolean
  /** Siguiente número sin reservarlo («F001-00000012»). */
  nextPreview: string
}

export interface DocumentJournalLineDTO {
  id: string
  accountCode: string
  accountName: string
  debit: string
  credit: string
  description: string | null
}

export interface DocumentJournalEntryDTO {
  id: string
  entryNumber: number | null
  entryDate: string
  description: string
  status: string
  lines: DocumentJournalLineDTO[]
}

export type LinkedTaxDocumentKind = 'DETRACCION' | 'RETENTION' | 'PERCEPTION'

export interface LinkedTaxDocumentDTO {
  id: string
  kind: LinkedTaxDocumentKind
  direction: string
  date: string
  reference: string | null
  ratePercent: string
  amount: string
  status: string
  salesInvoiceId: string | null
  purchaseInvoiceId: string | null
  cancelReason?: string | null
}

/** Comprobante al que pertenecen los tributos vinculados. */
export interface LinkedTaxInvoiceRef {
  id: string
  side: 'SALES' | 'PURCHASE'
}
