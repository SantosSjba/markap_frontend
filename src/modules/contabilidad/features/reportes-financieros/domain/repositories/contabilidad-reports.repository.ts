import type { FinancialReportQuery } from '../financial.types'
import type {
  CashFlowTreasuryDTO,
  ContabilidadDashboardDTO,
  FinancialAnalysisDTO,
  MonthlyResultsDTO,
  TrialBalanceDTO,
} from '../reports.types'

export interface ContabilidadReportsRepository {
  /** KPIs con la selección común de reportes (periodo / acumulado / rango, comparativo, empresa). */
  getDashboard(query: FinancialReportQuery): Promise<ContabilidadDashboardDTO>
  /** Ingresos, gastos y resultado de los 12 meses del año (una sola consulta). */
  getMonthlyResults(year: number, legalEntityId?: string): Promise<MonthlyResultsDTO>
  getTrialBalance(query: FinancialReportQuery, costCenterId?: string): Promise<TrialBalanceDTO>
  getFinancialAnalysis(query: FinancialReportQuery): Promise<FinancialAnalysisDTO>
  getCashFlowTreasury(periodId: string): Promise<CashFlowTreasuryDTO>
}
