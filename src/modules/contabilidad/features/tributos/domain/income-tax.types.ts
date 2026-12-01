export const CONTABILIDAD_INCOME_TAX_APP_SLUG = 'contabilidad'

export interface ContabilidadIncomeTaxSummaryDTO {
  periodId: string
  year: number
  month: number
  totalIncome: string
  totalExpenses: string
  netIncomeBeforeTax: string
  rentaAccountBalance: string
  estimatedTaxProvision: string
}

export interface ContabilidadIncomeTaxAdjustmentsDTO {
  deductibleAdjustments: string
  nonDeductibleAdjustments: string
  otherIncomeAdjustments: string
  otherExpenseAdjustments: string
  advancePaymentAmount: string
  notes: string | null
}

export interface ContabilidadIncomeTaxRetentionLineDTO {
  id: string
  issueDate: string
  counterpartyRuc: string
  counterpartyName: string
  documentRef: string | null
  taxableBase: string
  ratePercent: string
  amount: string
}

export interface ContabilidadIncomeTaxMonthlyTrendDTO {
  periodId: string
  year: number
  month: number
  label: string
  netIncome: string
  estimatedTax: string
  accumulatedNetIncome: string
  /** Ingresos netos del mes (base del pago a cuenta / cuota RER). */
  netRevenue?: string
  /** Pago a cuenta (o cuota RER) calculado automáticamente. */
  advancePayment?: string
  advanceRatePercent?: string
  advanceMethod?: string
  /** Pago a cuenta que se resta del impuesto anual (pagado registrado o calculado). */
  appliedAdvancePayment?: string
  /** REGISTERED (pagado registrado) | COMPUTED (calculado). */
  appliedAdvanceSource?: string
}

export interface ContabilidadIncomeTaxBracketLineDTO {
  label: string
  base: string
  ratePercent: string
  tax: string
}

export interface ContabilidadIncomeTaxAdvancePaymentDTO {
  method: string
  methodLabel: string
  ratePercent: string
  base: string
  amount: string
  /** Coeficiente usado o null si se aplicó el mínimo / 1% / RER. */
  coefficient: string | null
}

export interface ContabilidadIncomeTaxDetailDTO {
  periodId: string
  year: number
  month: number
  ruc: string
  legalName: string
  incomeTaxRatePercent: string
  totalIncome: string
  totalExpenses: string
  netIncomeBeforeTax: string
  taxableBase: string
  estimatedTaxProvision: string
  ytdNetIncome: string
  ytdTaxableBase: string
  /** Ajustes tributarios netos del año (ytdTaxableBase − ytdNetIncome). */
  ytdAdjustmentsNet?: string
  ytdEstimatedTax: string
  rentaAccountBalance: string
  adjustments: ContabilidadIncomeTaxAdjustmentsDTO
  retentionsPeriod: ContabilidadIncomeTaxRetentionLineDTO[]
  retentionsPeriodTotal: string
  retentionsYtdTotal: string
  /** Retenciones de renta SUFRIDAS (crédito contra el impuesto anual). */
  sufferedRetentionsYtdTotal?: string
  /** Pagos a cuenta aplicados del año: mes a mes, el pagado registrado o, si no, el calculado. */
  advancePaymentsYtd: string
  registeredAdvanceMonths?: number
  /** Impuesto estimado − pagos a cuenta aplicados − retenciones sufridas (con signo). */
  netTaxBalanceYtd: string
  monthlyTrend: ContabilidadIncomeTaxMonthlyTrendDTO[]
  taxRegime?: string
  taxRegimeLabel?: string
  uit?: string
  uitYear?: number
  uitIsProvisional?: boolean
  /** RER: false (la cuota mensual es definitiva). */
  hasAnnualReturn?: boolean
  ytdTaxBrackets?: ContabilidadIncomeTaxBracketLineDTO[]
  /** Pago a cuenta del periodo calculado automáticamente. */
  advancePayment?: ContabilidadIncomeTaxAdvancePaymentDTO
  computedAdvancePaymentsYtd?: string
  ytdNetRevenue?: string
}

export interface UpsertContabilidadIncomeTaxPeriodBody {
  deductibleAdjustments?: number | string
  nonDeductibleAdjustments?: number | string
  otherIncomeAdjustments?: number | string
  otherExpenseAdjustments?: number | string
  advancePaymentAmount?: number | string
  notes?: string | null
}

export interface ContabilidadIncomeTaxExportDTO {
  periodId: string
  year: number
  month: number
  ruc: string
  legalName: string
  generatedAt: string
  detail: ContabilidadIncomeTaxDetailDTO
}
