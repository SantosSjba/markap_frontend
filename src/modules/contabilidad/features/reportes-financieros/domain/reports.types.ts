import type { FinancialReportSelectionDTO } from './financial.types'

export const CONTABILIDAD_REPORTS_APP_SLUG = 'contabilidad'

export interface ContabilidadDashboardKpiDTO {
  key: string
  label: string
  value: string
  /** Valor del comparativo (null sin comparativo o si no aplica). */
  priorValue?: string | null
  format: 'money' | 'number' | 'percent' | 'text'
  hint?: string | null
}

export interface ContabilidadDashboardActivityDTO {
  id: string
  title: string
  detail: string
  occurredAt: string
  tone: 'primary' | 'success' | 'muted'
}

export interface ContabilidadDashboardDTO {
  /** Selección común (empresa, alcance, comparativo y ventanas). */
  selection: FinancialReportSelectionDTO
  /** Periodo ancla (null con rango de fechas). */
  periodId: string | null
  legalEntityId?: string
  year: number
  month: number
  /** «Octubre 2026» */
  periodLabel?: string
  /** Fecha de corte de los saldos (AAAA-MM-DD) */
  asOf?: string
  /** Corte del comparativo (null sin comparativo). */
  priorAsOf?: string | null
  kpis: ContabilidadDashboardKpiDTO[]
  recentActivity: ContabilidadDashboardActivityDTO[]
}

export interface TrialBalanceLineDTO {
  accountId: string
  accountCode: string
  accountName: string
  accountType: string
  accountTypeLabel?: string
  openingBalance: string
  totalDebit: string
  totalCredit: string
  balance: string
}

export interface TrialBalanceDTO {
  selection: FinancialReportSelectionDTO
  periodId: string | null
  year: number
  month: number
  lines: TrialBalanceLineDTO[]
  totalDebit: string
  totalCredit: string
  /** null cuando se filtra por centro de costo (reporte analítico) */
  isBalanced: boolean | null
  isAnalytical: boolean
  costCenterId: string | null
  costCenterLabel: string | null
}

export type FinancialRatioUnit = 'ratio' | 'percent' | 'times' | 'days'

export interface FinancialRatioDTO {
  key: string
  label: string
  value: string | null
  priorValue: string | null
  unit: FinancialRatioUnit
  description: string
  formula: string
}

export interface FinancialAnalysisDTO {
  selection: FinancialReportSelectionDTO
  periodId: string | null
  priorPeriodId: string | null
  year: number
  month: number
  ratios: FinancialRatioDTO[]
}

export interface CashFlowTreasuryRowDTO {
  movementType: string
  label: string
  inAmount: string
  outAmount: string
  netAmount: string
}

export interface CashFlowTreasuryDTO {
  periodId: string
  year: number
  month: number
  rows: CashFlowTreasuryRowDTO[]
  totalIn: string
  totalOut: string
  netChange: string
  cashIn: string
  cashOut: string
  bankIn: string
  bankOut: string
}

/** Ingresos, gastos y resultado de un mes (GET contabilidad-reports/monthly-results). */
export interface MonthlyResultRowDTO {
  month: number
  label: string
  dateFrom: string
  dateTo: string
  income: string
  expenses: string
  netSales: string
  result: string
}

export interface MonthlyResultsDTO {
  year: number
  legalEntityId: string
  ruc: string
  legalName: string
  months: MonthlyResultRowDTO[]
  totals: { income: string; expenses: string; netSales: string; result: string }
}
