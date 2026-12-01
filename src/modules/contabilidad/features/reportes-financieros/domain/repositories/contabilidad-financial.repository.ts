import type {
  BalanceSheetDTO,
  CashFlowMethod,
  CashFlowStatementDTO,
  FinancialReportQuery,
  IncomeStatementDTO,
  IncomeStatementFormat,
} from '../financial.types'
import type { FinancialExportRequest } from '../financial-export.types'

export interface ContabilidadFinancialRepository {
  getBalanceSheet(query: FinancialReportQuery): Promise<BalanceSheetDTO>
  getIncomeStatement(
    query: FinancialReportQuery,
    format: IncomeStatementFormat,
  ): Promise<IncomeStatementDTO>
  getCashFlowStatement(
    query: FinancialReportQuery,
    method: CashFlowMethod,
  ): Promise<CashFlowStatementDTO>
  downloadExport(
    request: FinancialExportRequest,
  ): Promise<{ data: Blob; headers: Record<string, unknown> }>
}
