import type {
  VentasAgentPerformanceRow,
  VentasCommissionsReport,
  VentasConversionReport,
  VentasFinancialFlowReport,
  VentasSalesByPeriodRow,
  VentasSummaryByKind,
  VentasSummaryKind,
  VentasSummaryParams,
} from '../reportes.types'
export interface VentasReportesRepository {
  salesByPeriod: (params: {
    startDate?: string
    endDate?: string
    granularity?: string
  }) => Promise<VentasSalesByPeriodRow[]>
  agentPerformance: (params: {
    startDate?: string
    endDate?: string
  }) => Promise<VentasAgentPerformanceRow[]>
  conversion: (params: { startDate?: string; endDate?: string }) => Promise<VentasConversionReport>
  financialFlow: (params: {
    startDate?: string
    endDate?: string
  }) => Promise<VentasFinancialFlowReport>
  commissions: (params: { startDate?: string; endDate?: string }) => Promise<VentasCommissionsReport>
  summary: <K extends VentasSummaryKind>(kind: K, params: VentasSummaryParams) => Promise<VentasSummaryByKind[K]>
}
