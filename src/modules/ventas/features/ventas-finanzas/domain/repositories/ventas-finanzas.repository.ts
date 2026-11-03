import type {
  BuyerPaymentRow,
  CommissionProfileRow,
  CommissionListParams,
  CommissionRow,
  CommissionStats,
  DocumentationCostRow,
  ProfitabilitySummary,
  UpdateCommissionBody,
  CompanyCommission,
  UpsertCompanyCommissionBody,
} from '../finanzas.types'
export interface VentasFinanzasRepository {
  /** Comisión de la inmobiliaria de un cierre (null si aún no se registró) */
  getCompanyCommission: (closingId: string) => Promise<CompanyCommission | null>
  upsertCompanyCommission: (
    closingId: string,
    body: UpsertCompanyCommissionBody,
  ) => Promise<CompanyCommission>
  /** Cobro: fecha y cuenta de la empresa donde ingresó */
  markCompanyCommissionCollected: (
    id: string,
    body: { paidAt: string; accountId: string },
  ) => Promise<CompanyCommission>
  markCompanyCommissionPending: (id: string) => Promise<CompanyCommission>
  listBuyerPayments: (params: {
    page?: number
    limit?: number
    buyerClientId?: string
    saleClosingId?: string
    kind?: string
    displayStatus?: string
  }) => Promise<{ data: BuyerPaymentRow[]; total: number }>
  createBuyerPayment: (body: {
    saleClosingId: string
    kind: string
    amount: number
    currency?: string
    dueDate: string
    notes?: string | null
  }) => Promise<unknown>
  markBuyerPaymentPaid: (id: string, body?: { paidAt?: string | null }) => Promise<unknown>
  listCommissions: (params: Partial<CommissionListParams>) => Promise<{
    data: CommissionRow[]
    total: number
  }>
  getCommissionStats: () => Promise<CommissionStats>
  /** Pago al asesor: la cuenta es desde donde salió el dinero */
  markCommissionPaid: (id: string, body: CommissionPayoutBody) => Promise<unknown>
  markCommissionPaymentPartPaid: (partId: string, body: CommissionPayoutBody) => Promise<unknown>
  recalculateCommission: (id: string) => Promise<unknown>
  updateCommission: (id: string, body: UpdateCommissionBody) => Promise<CommissionRow>
  listCommissionProfiles: () => Promise<CommissionProfileRow[]>
  upsertCommissionProfile: (body: {
    agentId: string
    commissionPercent: number
  }) => Promise<unknown>
  listDocumentationCosts: (params: {
    page?: number
    limit?: number
    saleClosingId?: string
    buyerClientId?: string
  }) => Promise<{ data: DocumentationCostRow[]; total: number }>
  createDocumentationCost: (body: {
    saleClosingId: string
    costType: string
    amount: number
    currency?: string
    description?: string | null
    expenseDate?: string | null
  }) => Promise<unknown>
  getProfitability: (closingId: string) => Promise<ProfitabilitySummary>
}

export interface CommissionPayoutBody {
  paidAt?: string | null
  accountId: string
}
