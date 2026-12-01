import { apiClient } from '@shared/infrastructure/http/api-client'
import { financialReportSearchParams } from '../../domain/report-query'
import type { ContabilidadFinancialRepository } from '../../domain/repositories/contabilidad-financial.repository'

const BASE = '/contabilidad-financial-statements'

export const contabilidadFinancialApiRepository: ContabilidadFinancialRepository = {
  getBalanceSheet: (query) =>
    apiClient.get(`${BASE}/balance-sheet?${financialReportSearchParams(query)}`).then((r) => r.data),

  getIncomeStatement: (query, format) =>
    apiClient
      .get(`${BASE}/income-statement?${financialReportSearchParams(query, { format })}`)
      .then((r) => r.data),

  getCashFlowStatement: (query, method) =>
    apiClient
      .get(`${BASE}/cash-flow?${financialReportSearchParams(query, { method })}`)
      .then((r) => r.data),

  downloadExport(request) {
    const params = financialReportSearchParams(request.query, {
      type: request.kind,
      format: request.statementFormat,
      method: request.method,
      costCenterId: request.costCenterId,
    })
    return apiClient.get<Blob>(`${BASE}/export/${request.format}?${params}`, {
      responseType: 'blob',
    })
  },
}
