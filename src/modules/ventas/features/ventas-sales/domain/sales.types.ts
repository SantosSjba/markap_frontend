export const VENTAS_SALES_APP_SLUG = 'ventas' as const

export interface SaleProcessParticipant {
  id: string
  fullName: string
  documentNumber: string
  documentTypeName?: string | null
  primaryPhone: string
  primaryEmail?: string | null
  clientType?: string
  isPrimary?: boolean
}

export type SaleCommissionCalculationType = 'PERCENT' | 'FIXED'

export type SaleCommissionDeductibleType = 'TRAVEL' | 'TAX' | 'NOTARY' | 'REGISTRY' | 'OTHER'

export interface SaleCommissionPaymentPart {
  id: string
  partNumber: number
  label: string | null
  amount: number
  dueDate: string | null
  status: string
  paidAt: string | null
}

export interface SaleCommissionDeductible {
  id: string
  deductibleType: SaleCommissionDeductibleType | string
  description: string | null
  amount: number
}

export interface SaleProcessCommission {
  id: string
  amount: number
  /** Moneda de la comisión, sus deducibles y cuotas */
  currency: string
  grossAmount?: number
  deductiblesTotal?: number
  netPayable?: number
  calculationType: SaleCommissionCalculationType | string
  percentApplied: number | null
  /** En % pagada en otra moneda que la venta */
  exchangeRate?: number | null
  status: string
  paidAt: string | null
  saleClosingId: string | null
  agent: { id: string; fullName: string; type?: string }
  paymentParts?: SaleCommissionPaymentPart[]
  deductibles?: SaleCommissionDeductible[]
}

export interface CreateProcessCommissionPaymentPartInput {
  label?: string | null
  amount?: number | null
  percentOfNet?: number | null
  dueDate?: string | null
}

export interface CreateProcessCommissionDeductibleInput {
  deductibleType: SaleCommissionDeductibleType | string
  description?: string | null
  amount: number
}

export interface CreateProcessCommissionInput {
  agentId: string
  calculationType: SaleCommissionCalculationType
  percent?: number | null
  fixedAmount?: number | null
  /** Moneda de la comisión; por defecto la del inmueble */
  currency?: string | null
  /** En % con otra moneda: 1 unidad de la moneda del inmueble = exchangeRate de la comisión */
  exchangeRate?: number | null
  paymentParts?: CreateProcessCommissionPaymentPartInput[]
  deductibles?: CreateProcessCommissionDeductibleInput[]
}

export interface SaleFinancingChannel {
  id: string
  code: string
  name: string
  category: 'BANK' | 'PAYMENT_METHOD' | 'OWN_FUNDS' | 'OTHER' | string
}

export interface SaleProcessPropertyDetail {
  id: string
  code: string
  addressLine: string
  salePrice: number | null
  saleCurrency?: string
  projectName?: string | null
  listingStatus?: string | null
  area?: number | null
  bedrooms?: number | null
  bathrooms?: number | null
  propertyTypeName?: string | null
  locationLabel?: string | null
  /** Propietario principal según ficha del inmueble */
  primaryOwner?: SaleProcessParticipant | null
}

export interface SaleProcessListRow {
  id: string
  code: string
  title: string | null
  pipelineStage: string
  status: string
  lostReason?: string | null
  closedAt?: string | null
  buyer: { id: string; fullName: string; primaryPhone: string }
  buyers?: SaleProcessParticipant[]
  owners?: SaleProcessParticipant[]
  property: SaleProcessPropertyDetail
  agent: { id: string; fullName: string } | null
  financingChannel?: SaleFinancingChannel | null
  commissions?: SaleProcessCommission[]
  createdAt?: string
  updatedAt?: string
  /** @deprecated use commissions */
  commission?: SaleProcessCommission | null
}

export type SaleSeparationStatus = 'ACTIVE' | 'EXPIRED' | 'CLOSED'

export interface SaleSeparationRow {
  id: string
  amount: number
  currency: string
  separationDate: string
  /** Fecha límite de la reserva (opcional) */
  expiresAt?: string | null
  status: string
  notes?: string | null
  receiptFilePath: string | null
  receiptArchivoId?: string | null
  downloadUrl?: string | null
  createdAt?: string
  buyer: { id: string; fullName: string; documentNumber?: string | null; primaryPhone?: string | null }
  property: {
    id: string
    code: string
    addressLine: string
    salePrice?: number | null
    saleCurrency?: string | null
    listingStatus?: string | null
    propertyTypeName?: string | null
  }
  saleProcess: { id: string; code: string; pipelineStage?: string; status?: string } | null
  /** Cierre que consumió la separación */
  closing?: { id: string; closedAt: string } | null
}

/** Resumen de separaciones (GET /separations/stats) */
export interface SaleSeparationStats {
  active: number
  expired: number
  closed: number
  /** Activas vencidas o que vencen en los próximos 7 días */
  expiringSoon: number
  activeAmountByCurrency: { currency: string; amount: number }[]
}

export interface SaleClosingRow {
  id: string
  finalPrice: number
  paymentType: string
  closedAt: string
  contractFilePath: string | null
  contractArchivoId?: string | null
  downloadUrl?: string | null
  buyer: { id: string; fullName: string }
  /** `saleCurrency`: moneda de la venta (precio final, pagos y costos del cierre) */
  property: { id: string; code: string; addressLine: string; saleCurrency?: string }
  agent: { id: string; fullName: string } | null
  commission: {
    id: string
    amount: number
    status: string
    percentApplied: number | null
  } | null
}

export interface SaleProcessNoteRow {
  id: string
  body: string
  createdAt: string
}

export interface SaleProcessActivityRow {
  id: string
  activityType: string
  title: string
  description: string | null
  createdAt: string
}

export interface SaleProcessReminderRow {
  id: string
  title: string
  dueAt: string
  completedAt: string | null
}

/** Detalle de proceso (GET /processes/:id) */
export interface SaleProcessDetail extends SaleProcessListRow {
  notes: SaleProcessNoteRow[]
  activities: SaleProcessActivityRow[]
  reminders: SaleProcessReminderRow[]
  /** Separaciones registradas sobre este proceso (más recientes primero) */
  separations?: {
    id: string
    buyerClientId: string
    amount: number
    currency: string
    separationDate: string
    expiresAt: string | null
    status: string
    notes: string | null
    receiptFilePath: string | null
    receiptArchivoId: string | null
  }[]
  /** Cierre de la venta (como máximo uno) */
  closings?: {
    id: string
    finalPrice: number
    paymentType: string
    closedAt: string
    notes: string | null
    contractFilePath: string | null
    contractArchivoId: string | null
    saleSeparationId: string | null
  }[]
}

export interface SaleClosingReadiness {
  ok: boolean
  missing: string[]
  checklist: Record<string, unknown> | null
}

export interface SaleComplianceChecklist {
  id?: string
  applicationId?: string
  propertyId: string
  buyerClientId: string
  titleStudyChecked?: boolean
  criChecked?: boolean
  noLiensChecked?: boolean
  municipalTaxClearanceChecked?: boolean
  minutaSigned?: boolean
  publicDeedSigned?: boolean
  notarialPartSubmitted?: boolean
  sunarpStatus?: 'PENDING' | 'SUBMITTED' | 'OBSERVED' | 'REGISTERED'
  sunarpSubmittedAt?: string | null
  sunarpObservedAt?: string | null
  sunarpRegisteredAt?: string | null
  sunarpObservationNotes?: string | null
  alcabalaApplicable?: boolean
  alcabalaAmount?: number | null
  alcabalaCurrency?: string | null
  alcabalaPaidAt?: string | null
  rent2Applicable?: boolean
  rent2Amount?: number | null
  rent2Currency?: string | null
  rent2PaidAt?: string | null
  bankedPaymentRequired?: boolean
  bankedPaymentVerified?: boolean
  /** Código del catálogo de bancos y medios de pago */
  paymentMethod?: string | null
  paymentAmount?: number | null
  paymentCurrency?: string | null
  bankOperationNumber?: string | null
  bankName?: string | null
  bankAccountHolder?: string | null
  paymentEvidencePath?: string | null
  paymentEvidenceArchivoId?: string | null
  paymentEvidenceDownloadUrl?: string | null
  fundsSourceDeclared?: boolean
  beneficialOwnerDeclared?: boolean
  kycRiskLevel?: 'PENDING' | 'LOW' | 'MEDIUM' | 'HIGH'
  complianceNotes?: string | null
}

export interface SaleComplianceDocument {
  id: string
  docType: string
  filePath: string
  archivoId?: string | null
  downloadUrl?: string | null
  issuedAt: string | null
  verifiedAt: string | null
  verifiedBy: string | null
  notes: string | null
  createdAt: string
}

export interface SaleTaxPreview {
  /** Los tributos se liquidan en soles */
  currency: string
  exchangeRate: number
  salePrice: number
  acquisitionCost: number
  uit: number
  alcabala: { applicable: boolean; taxableBase: number; amount: number }
  rent2: { applicable: boolean; capitalGain: number; amount: number }
  legalNote: string
}

export interface CompliancePendingItem {
  checklistId: string
  propertyId: string
  buyerClientId: string
  sunarpStatus: string
  nextActionAt: string | null
  lastAlertSentAt: string | null
  severity: 'HIGH' | 'MEDIUM' | 'LOW'
  missing: string[]
}

/** Resumen de procesos (GET /processes/stats) */
export interface SaleProcessStats {
  total: number
  active: number
  won: number
  lost: number
  createdThisMonth: number
  activeByStage: Record<string, number>
  /** Precio de lista de los inmuebles en procesos activos, por moneda */
  activeValueByCurrency: { currency: string; amount: number; count: number }[]
}
