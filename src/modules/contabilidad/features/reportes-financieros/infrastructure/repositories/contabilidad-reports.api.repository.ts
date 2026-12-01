import { apiClient } from '@shared/infrastructure/http/api-client'
import { CONTABILIDAD_REPORTS_APP_SLUG } from '../../domain/reports.types'
import { financialReportSearchParams } from '../../domain/report-query'
import type { ContabilidadReportsRepository } from '../../domain/repositories/contabilidad-reports.repository'

function periodQs(periodId: string) {
  const u = new URLSearchParams()
  u.set('applicationSlug', CONTABILIDAD_REPORTS_APP_SLUG)
  u.set('periodId', periodId)
  return u.toString()
}

export const contabilidadReportsApiRepository: ContabilidadReportsRepository = {
  getDashboard: (query) =>
    apiClient
      .get(`/contabilidad-reports/dashboard?${financialReportSearchParams(query)}`)
      .then((r) => r.data),

  getMonthlyResults: (year, legalEntityId) => {
    const u = new URLSearchParams()
    u.set('applicationSlug', CONTABILIDAD_REPORTS_APP_SLUG)
    u.set('year', String(year))
    if (legalEntityId) u.set('legalEntityId', legalEntityId)
    return apiClient.get(`/contabilidad-reports/monthly-results?${u}`).then((r) => r.data)
  },

  getTrialBalance: (query, costCenterId) =>
    apiClient
      .get(
        `/contabilidad-reports/trial-balance?${financialReportSearchParams(
          { ...query, compare: 'NONE' },
          { costCenterId },
        )}`,
      )
      .then((r) => r.data),

  getFinancialAnalysis: (query) =>
    apiClient
      .get(`/contabilidad-reports/financial-analysis?${financialReportSearchParams(query)}`)
      .then((r) => r.data),

  getCashFlowTreasury: (periodId) =>
    apiClient.get(`/contabilidad-reports/cash-flow-treasury?${periodQs(periodId)}`).then((r) => r.data),
}
