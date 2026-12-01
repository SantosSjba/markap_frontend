export const CONTABILIDAD_TAXES_APP_SLUG = 'contabilidad'

/** Umbral SPOT / retención IGV (importe total con IGV, en soles). */
export const WITHHOLDING_THRESHOLD_PEN = 700

export const DETRACTION_STATUS = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
} as const

export const WITHHOLDING_DIRECTION = {
  PRACTICED: 'PRACTICED',
  SUFFERED: 'SUFFERED',
} as const

export type WithholdingDirection = (typeof WITHHOLDING_DIRECTION)[keyof typeof WITHHOLDING_DIRECTION]

/** Detracción (SPOT), retención o percepción. */
export type WithholdingKind = 'DETRACCION' | 'RETENCION' | 'PERCEPCION'

export const RETENTION_TYPE = {
  IGV: 'IGV',
  RENTA: 'RENTA',
} as const

/** Tasas por defecto (el backend manda; se usan si la respuesta no las trae). */
export const DEFAULT_RETENTION_RATES = { IGV: 3, RENTA: 8 } as const
export const PERCEPTION_RATE_OPTIONS = [
  { value: '2', label: '2% — venta interna (general)' },
  { value: '0.5', label: '0.5% — comprador agente de percepción' },
  { value: '1', label: '1% — combustibles' },
] as const

// ------------------------------------------------------------------
// Parámetros tributarios
// ------------------------------------------------------------------

export interface ContabilidadIgvRateSnapshotDTO {
  rateKind: string
  validFrom: string | null
  igvPercent: number
  ipmPercent: number
  totalPercent: number
  isCustom: boolean
}

export interface ContabilidadRegimeParameterDTO {
  regime: string
  validFrom: string
  annualRatePercent: number | null
  reducedBracketRatePercent: number | null
  reducedBracketLimitUit: number | null
  advanceMinimumPercent: number | null
  advanceReducedPercent: number | null
  advanceReducedLimitUit: number | null
  monthlyFinalRatePercent: number | null
  incomeLimitUit: number | null
  incomeLimitAmount: number | null
  hasAnnualReturn: boolean
  legalReference?: string | null
}

export interface ContabilidadTaxParamsSnapshotDTO {
  date: string
  year: number
  uit: number
  uitYear: number
  uitIsProvisional: boolean
  igv: ContabilidadIgvRateSnapshotDTO
  standardIgv: ContabilidadIgvRateSnapshotDTO
  regime: ContabilidadRegimeParameterDTO
}

export interface ContabilidadTaxParametersResponse {
  params: ContabilidadTaxParamsSnapshotDTO
  tables: {
    uit: { year: number; amount: number; legalReference?: string | null }[]
    igvRates: {
      rateKind: string
      validFrom: string
      igvPercent: number
      ipmPercent: number
      legalReference?: string | null
    }[]
    regimes: ContabilidadRegimeParameterDTO[]
  }
  igvRateMode: string
  igvRateModeLabels: Record<string, string>
}

// ------------------------------------------------------------------
// Liquidación IGV
// ------------------------------------------------------------------

export interface ContabilidadIgvSplitDTO {
  igv: string
  ipm: string
}

export interface ContabilidadIgvSummaryDTO {
  periodId: string
  year: number
  month: number
  /** Tasa total (IGV + IPM). */
  igvPercent: number
  igvOnlyPercent: number
  ipmPercent: number
  salesTaxableBase: string
  purchaseTaxableBase: string
  purchaseCreditIgv: string
  purchaseCreditNoteIgv: string
  salesDebitIgv: string
  salesCreditNoteIgv: string
  /** Retenciones SUFRIDAS del periodo. */
  retentionsIgv: string
  /** Percepciones SUFRIDAS del periodo. */
  perceptionsIgv: string
  netDebitIgv: string
  netCreditIgv: string
  previousCreditBalance: string
  taxResult: string
  ownTaxPayable: string
  previousPerceptionsBalance: string
  perceptionsApplied: string
  perceptionsCarryForward: string
  previousRetentionsBalance: string
  retentionsApplied: string
  retentionsCarryForward: string
  balanceToPay: string
  balanceInFavor: string
  practiced: {
    retentionsPdt626: string
    perceptionsPdt697: string
  }
  split: {
    debit: ContabilidadIgvSplitDTO
    credit: ContabilidadIgvSplitDTO
    payable: ContabilidadIgvSplitDTO
  }
}

export interface ContabilidadTaxDashboardDTO {
  igvPercent: number
  igvOnlyPercent?: number
  ipmPercent?: number
  isDetractionAgent: boolean
  isRetentionAgent: boolean
  isPerceptionAgent: boolean
  summary: ContabilidadIgvSummaryDTO | null
  statusLabels?: Record<string, string>
  retentionTypeLabels?: Record<string, string>
  perceptionTypeLabels?: Record<string, string>
}

export interface ContabilidadPdt621ExportDTO {
  periodId: string
  year: number
  month: number
  ruc: string
  legalName: string
  igvSummary: ContabilidadIgvSummaryDTO
  detraccionesTotal: string
  /** Retenciones IGV practicadas (PDT 626). */
  retencionesTotal: string
  /** Percepciones practicadas (PDT 697). */
  percepcionesTotal: string
  /** Retenciones de renta de cuarta categoría practicadas. */
  retencionesRenta4taTotal?: string
  generatedAt: string
}

// ------------------------------------------------------------------
// Detracciones / retenciones / percepciones
// ------------------------------------------------------------------

export interface ContabilidadDetraccionRateDTO {
  id: string
  sunatCode: string
  description: string
  ratePercent: string
  minAmount: string
  isActive: boolean
  validFrom?: string | null
  validTo?: string | null
  annex?: string | null
}

export interface ContabilidadDetraccionRatesResponse {
  rates: ContabilidadDetraccionRateDTO[]
  thresholdPen?: number
}

export interface ContabilidadDetraccionDTO {
  id: string
  periodId: string
  direction?: string
  purchaseInvoiceId: string | null
  salesInvoiceId?: string | null
  invoiceFullNumber: string | null
  rateId: string | null
  rateDescription: string | null
  supplierRuc: string
  supplierName: string
  certificateNumber: string
  operationDate: string
  baseAmount: string
  ratePercent: string
  amount: string
  status: string
  paidAt: string | null
  treasuryMovementId: string | null
  journalEntryId: string | null
  createdAt: string
}

export interface ContabilidadRetentionDTO {
  id: string
  periodId: string
  retentionType: string
  direction?: string
  counterpartyRuc: string
  counterpartyName: string
  documentType: string | null
  documentSeries: string | null
  documentNumber: string | null
  fullDocument: string | null
  issueDate: string
  taxableBase: string
  ratePercent: string
  amount: string
  purchaseInvoiceId: string | null
  salesInvoiceId?: string | null
  invoiceFullNumber?: string | null
  journalEntryId: string | null
  status: string
  createdAt: string
}

export interface ContabilidadPerceptionDTO {
  id: string
  periodId: string
  perceptionType: string
  direction?: string
  customerRuc: string
  customerName: string
  salesInvoiceId: string | null
  purchaseInvoiceId?: string | null
  invoiceFullNumber: string | null
  issueDate: string
  taxableBase: string
  ratePercent: string
  amount: string
  treasuryMovementId: string | null
  journalEntryId: string | null
  status: string
  createdAt: string
}

export interface ContabilidadDetraccionesResponse {
  detracciones: ContabilidadDetraccionDTO[]
  statusLabels: Record<string, string>
}

export interface ContabilidadRetentionsResponse {
  retentions: ContabilidadRetentionDTO[]
  retentionTypeLabels: Record<string, string>
  directionLabels?: Record<string, string>
  /** ACTIVE → Vigente, CANCELLED → Anulada. */
  statusLabels?: Record<string, string>
  defaultRates?: { IGV: number; RENTA: number }
}

export interface ContabilidadPerceptionsResponse {
  perceptions: ContabilidadPerceptionDTO[]
  perceptionTypeLabels: Record<string, string>
  directionLabels?: Record<string, string>
  /** ACTIVE → Vigente, CANCELLED → Anulada. */
  statusLabels?: Record<string, string>
  defaultRate?: number
}

export interface CreateDetraccionBody {
  periodId: string
  direction: WithholdingDirection
  purchaseInvoiceId?: string | null
  salesInvoiceId?: string | null
  rateId?: string | null
  certificateNumber: string
  operationDate: string
  baseAmount: number | string
  ratePercent?: number | string
  amount?: number | string
}

export interface PayDetraccionBody {
  paymentDate: string
  description: string
  sourceType: 'CASH' | 'BANK'
  cashBoxId?: string | null
  bankAccountId?: string | null
}

export interface CreateRetentionBody {
  periodId: string
  retentionType: string
  direction: WithholdingDirection
  purchaseInvoiceId?: string | null
  salesInvoiceId?: string | null
  issueDate: string
  taxableBase: number | string
  ratePercent?: number | string
  amount?: number | string
}

export interface CreatePerceptionBody {
  periodId: string
  perceptionType: string
  direction: WithholdingDirection
  salesInvoiceId?: string | null
  purchaseInvoiceId?: string | null
  issueDate: string
  taxableBase: number | string
  ratePercent?: number | string
  amount?: number | string
  description?: string | null
}

export type WithholdingSubmitPayload =
  | { kind: 'DETRACCION'; body: CreateDetraccionBody }
  | { kind: 'RETENCION'; body: CreateRetentionBody }
  | { kind: 'PERCEPCION'; body: CreatePerceptionBody }

/** `POST contabilidad-taxes/{detracciones,retentions,perceptions}/:id/cancel`. */
export interface CancelWithholdingBody {
  reason: string
  reversalDate?: string | null
}

/** Comprobante de venta o compra para vincular una detracción/retención/percepción. */
export interface TaxInvoiceLookupDTO {
  id: string
  source: 'SALES' | 'PURCHASE'
  fullNumber: string
  issueDate: string
  counterpartyName: string
  counterpartyRuc: string
  currencyCode: string
  taxableBase: string
  igvAmount: string
  totalAmount: string
  balanceAmount: string
  detraccionAmount: string
  status: string
}

/** Caja o cuenta bancaria para pagar una detracción. */
export interface TaxPaymentSourceDTO {
  id: string
  label: string
  isNationBank: boolean
}
