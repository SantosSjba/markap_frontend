export const CONTABILIDAD_FINANCIAL_APP_SLUG = 'contabilidad'

/** PERIOD = el mes; YTD = acumulado del año hasta el mes; RANGE = rango de fechas. */
export type FinancialReportScope = 'PERIOD' | 'YTD' | 'RANGE'
/** Comparativo: periodo anterior, mismo periodo del año anterior o sin comparar. */
export type FinancialReportCompare = 'PRIOR_PERIOD' | 'PRIOR_YEAR' | 'NONE'

/** Consulta común de los reportes financieros (query HTTP). */
export interface FinancialReportQuery {
  periodId?: string
  legalEntityId?: string
  scope: FinancialReportScope
  compare: FinancialReportCompare
  /** AAAA-MM-DD (solo RANGE) */
  dateFrom?: string
  dateTo?: string
}

export interface FinancialReportWindowDTO {
  dateFrom: string
  dateTo: string
  /** «Octubre 2026», «Enero – Octubre 2026», «01/03/2026 – 15/04/2026» */
  label: string
}

/** Selección resuelta por el backend: viene en todos los reportes. */
export interface FinancialReportSelectionDTO {
  legalEntityId: string
  ruc: string
  legalName: string
  scope: FinancialReportScope
  compare: FinancialReportCompare
  periodId: string | null
  year: number
  month: number
  current: FinancialReportWindowDTO
  prior: FinancialReportWindowDTO | null
}

export type BalanceClassification = 'CURRENT' | 'NON_CURRENT'

export interface FinancialStatementLineDTO {
  accountId: string
  accountCode: string
  accountName: string
  accountType: string
  level: number
  amount: string
  priorAmount: string | null
  classification?: BalanceClassification | null
}

export interface FinancialStatementSectionDTO {
  lines: FinancialStatementLineDTO[]
  total: string
  priorTotal?: string | null
}

export interface BalanceSheetGroupDTO extends FinancialStatementSectionDTO {
  current: FinancialStatementSectionDTO
  nonCurrent: FinancialStatementSectionDTO
}

/** Líneas sintéticas del patrimonio que arma el backend. */
export const BALANCE_PRIOR_YEARS_RESULT_ID = '__prior_years_result__'
export const BALANCE_NET_INCOME_ID = '__net_income__'

export interface BalanceSheetDTO {
  selection: FinancialReportSelectionDTO
  periodId: string | null
  priorPeriodId: string | null
  year: number
  month: number
  asOfLabel: string
  /** Fecha de corte AAAA-MM-DD */
  asOf: string
  priorAsOf: string | null
  assets: BalanceSheetGroupDTO
  liabilities: BalanceSheetGroupDTO
  equity: FinancialStatementSectionDTO
  netIncomePeriod: string
  priorYearsResult: string
  totalLiabilitiesAndEquity: string
  priorTotalLiabilitiesAndEquity: string | null
  isBalanced: boolean
  difference: string
}

export type IncomeStatementFormat = 'NATURALEZA' | 'FUNCION'

export interface IncomeStatementAccountDTO {
  accountId: string
  accountCode: string
  accountName: string
  amount: string
  priorAmount: string | null
}

export type StatementRowKind = 'line' | 'subtotal' | 'total'

export interface IncomeStatementRowDTO {
  key: string
  label: string
  kind: StatementRowKind
  /** Haber − debe: positivo aumenta el resultado; costos y gastos vienen negativos. */
  amount: string
  priorAmount: string | null
  accounts?: IncomeStatementAccountDTO[]
}

export interface IncomeStatementDTO {
  selection: FinancialReportSelectionDTO
  format: IncomeStatementFormat
  formatLabel: string
  periodId: string | null
  priorPeriodId: string | null
  year: number
  month: number
  rows: IncomeStatementRowDTO[]
  income: FinancialStatementSectionDTO
  expenses: FinancialStatementSectionDTO
  netIncome: string
  priorNetIncome: string | null
}

export type CashFlowMethod = 'INDIRECT' | 'DIRECT'
export type CashFlowActivity = 'OPERATING' | 'INVESTING' | 'FINANCING'

export interface CashFlowLineDTO {
  key: string
  label: string
  amount: string
  priorAmount: string | null
}

export interface CashFlowSectionDTO {
  activity: CashFlowActivity
  label: string
  lines: CashFlowLineDTO[]
  total: string
  priorTotal: string | null
}

export interface CashFlowStatementDTO {
  selection: FinancialReportSelectionDTO
  method: CashFlowMethod
  methodLabel: string
  periodId: string | null
  priorPeriodId: string | null
  year: number
  month: number
  sections: CashFlowSectionDTO[]
  netCashChange: string
  priorNetCashChange: string | null
  openingCash: string
  closingCash: string
  priorOpeningCash: string | null
  priorClosingCash: string | null
  /** Saldo inicial + variación = saldo final de la cuenta 10 */
  reconciles: boolean
  difference: string
}
