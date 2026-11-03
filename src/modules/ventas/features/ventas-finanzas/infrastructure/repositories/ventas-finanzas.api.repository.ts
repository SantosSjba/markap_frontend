import { apiClient } from '@shared/infrastructure/http/api-client'
import {
  VENTAS_FINANZAS_APP_SLUG,
  type BuyerPaymentRow,
  type CommissionProfileRow,
  type CommissionListParams,
  type CommissionRow,
  type CommissionStats,
  type DocumentationCostRow,
  type ProfitabilitySummary,
  type UpdateCommissionBody,
  type CompanyCommission,
} from '../../domain/finanzas.types'
import type { VentasFinanzasRepository } from '../../domain/repositories/ventas-finanzas.repository'
const scope = { applicationSlug: VENTAS_FINANZAS_APP_SLUG } as const

function qs(params: Record<string, string | number | undefined>) {
  const u = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') u.set(k, String(v))
  })
  return u.toString()
}

export const ventasFinanzasApiRepository: VentasFinanzasRepository = {
  getCompanyCommission: (closingId) =>
    apiClient
      .get<CompanyCommission | null>(
        `/ventas-company-commissions/closings/${encodeURIComponent(closingId)}?${qs({ ...scope })}`,
      )
      .then((r) => r.data || null),

  upsertCompanyCommission: (closingId, body) =>
    apiClient
      .put<CompanyCommission>(
        `/ventas-company-commissions/closings/${encodeURIComponent(closingId)}?${qs({ ...scope })}`,
        body,
      )
      .then((r) => r.data),

  markCompanyCommissionCollected: (id, body) =>
    apiClient
      .patch<CompanyCommission>(
        `/ventas-company-commissions/${encodeURIComponent(id)}/mark-collected?${qs({ ...scope })}`,
        body,
      )
      .then((r) => r.data),

  markCompanyCommissionPending: (id) =>
    apiClient
      .patch<CompanyCommission>(
        `/ventas-company-commissions/${encodeURIComponent(id)}/mark-pending?${qs({ ...scope })}`,
      )
      .then((r) => r.data),

  listBuyerPayments: (params: {
    page?: number
    limit?: number
    buyerClientId?: string
    saleClosingId?: string
    kind?: string
    displayStatus?: string
  }) =>
    apiClient
      .get<{
        data: BuyerPaymentRow[]
        total: number
      }>(`/ventas-finanzas/buyer-payments?${qs({ ...scope, ...params })}`)
      .then((r) => r.data),

  createBuyerPayment: (body: {
    saleClosingId: string
    kind: string
    amount: number
    currency?: string
    dueDate: string
    notes?: string | null
  }) =>
    apiClient.post(`/ventas-finanzas/buyer-payments?${qs({ ...scope })}`, body).then((r) => r.data),

  markBuyerPaymentPaid: (id: string, body?: { paidAt?: string | null }) =>
    apiClient
      .patch(
        `/ventas-finanzas/buyer-payments/${encodeURIComponent(id)}/mark-paid?${qs({ ...scope })}`,
        body ?? {},
      )
      .then((r) => r.data),

  listCommissions: (params: Partial<CommissionListParams>) =>
    apiClient
      .get<{
        data: CommissionRow[]
        total: number
      }>(`/ventas-finanzas/commissions?${qs({ ...scope, ...params })}`)
      .then((r) => r.data),

  getCommissionStats: () =>
    apiClient
      .get<CommissionStats>(`/ventas-finanzas/commissions/stats?${qs({ ...scope })}`)
      .then((r) => r.data),

  markCommissionPaid: (id, body) =>
    apiClient
      .patch(
        `/ventas-finanzas/commissions/${encodeURIComponent(id)}/mark-paid?${qs({ ...scope })}`,
        body,
      )
      .then((r) => r.data),

  markCommissionPaymentPartPaid: (partId, body) =>
    apiClient
      .patch(
        `/ventas-finanzas/commission-payment-parts/${encodeURIComponent(partId)}/mark-paid?${qs({ ...scope })}`,
        body,
      )
      .then((r) => r.data),

  recalculateCommission: (id: string) =>
    apiClient
      .post(
        `/ventas-finanzas/commissions/${encodeURIComponent(id)}/recalculate-from-profile?${qs({ ...scope })}`,
      )
      .then((r) => r.data),

  updateCommission: (id: string, body: UpdateCommissionBody) =>
    apiClient
      .patch<CommissionRow>(`/ventas-finanzas/commissions/${encodeURIComponent(id)}?${qs({ ...scope })}`, body)
      .then((r) => r.data),

  listCommissionProfiles: () =>
    apiClient
      .get<CommissionProfileRow[]>(`/ventas-finanzas/agent-commission-profiles?${qs({ ...scope })}`)
      .then((r) => r.data),

  upsertCommissionProfile: (body: { agentId: string; commissionPercent: number }) =>
    apiClient
      .put(`/ventas-finanzas/agent-commission-profiles?${qs({ ...scope })}`, body)
      .then((r) => r.data),

  listDocumentationCosts: (params: {
    page?: number
    limit?: number
    saleClosingId?: string
    buyerClientId?: string
  }) =>
    apiClient
      .get<{
        data: DocumentationCostRow[]
        total: number
      }>(`/ventas-finanzas/documentation-costs?${qs({ ...scope, ...params })}`)
      .then((r) => r.data),

  createDocumentationCost: (body: {
    saleClosingId: string
    costType: string
    amount: number
    currency?: string
    description?: string | null
    expenseDate?: string | null
  }) =>
    apiClient
      .post(`/ventas-finanzas/documentation-costs?${qs({ ...scope })}`, body)
      .then((r) => r.data),

  getProfitability: (closingId: string) =>
    apiClient
      .get<ProfitabilitySummary>(
        `/ventas-finanzas/closings/${encodeURIComponent(closingId)}/profitability?${qs({ ...scope })}`,
      )
      .then((r) => r.data),
}
