import type { CashFlowMethod, FinancialReportQuery, IncomeStatementFormat } from './financial.types'

export type FinancialExportKind =
  | 'balance-sheet'
  | 'income-statement'
  | 'trial-balance'
  | 'cash-flow'
  | 'financial-analysis'

export type FinancialExportFormat = 'excel' | 'pdf'

/** Parámetros del exporte en el backend (misma selección que el reporte en pantalla). */
export interface FinancialExportRequest {
  kind: FinancialExportKind
  format: FinancialExportFormat
  query: FinancialReportQuery
  statementFormat?: IncomeStatementFormat
  method?: CashFlowMethod
  costCenterId?: string
}
