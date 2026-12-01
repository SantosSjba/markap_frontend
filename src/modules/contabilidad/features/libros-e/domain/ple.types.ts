export const CONTABILIDAD_PLE_APP_SLUG = 'contabilidad'

export interface ContabilidadPleBookDTO {
  code: string
  name: string
  description: string
  sunatStructure: string
}

export interface ContabilidadPleValidationIssueDTO {
  severity: 'error' | 'warning'
  bookCode: string
  code: string
  message: string
  context?: string
  lineNumber?: number
  linePreview?: string
}

export interface ContabilidadPleGeneratedFileDTO {
  bookCode: string
  bookName: string
  fileName: string
  lineCount: number
  content: string
  issues: ContabilidadPleValidationIssueDTO[]
}

export interface ContabilidadPleGenerateResultDTO {
  periodId: string
  year: number
  month: number
  ruc: string
  legalName: string
  files: ContabilidadPleGeneratedFileDTO[]
  errors: ContabilidadPleValidationIssueDTO[]
  warnings: ContabilidadPleValidationIssueDTO[]
  generatedAt: string
  blocked: boolean
  exportLogId?: string
}

export interface ContabilidadPleMandatoryProfileDTO {
  taxRegime: string
  taxRegimeLabel: string
  mandatoryBookCodes: string[]
  optionalBookCodes: string[]
  books: {
    code: string
    name: string
    mandatory: boolean
    /** No disponible en PLE porque la empresa lleva RV/RC en SIRE. */
    replacedBySire?: boolean
  }[]
  sireObligated?: boolean
  /** Registros que se llevan en SIRE (140400 RVIE / 080400 RCE). */
  sireBookCodes?: string[]
  previousYearIncome?: string | null
  incomeInUit?: string | null
  uit?: string
  bracket?: string
  notes?: string[]
}

export type ContabilidadSireBook = 'RVIE' | 'RCE'
/** Código de oportunidad SIRE: 02 reemplazo de la propuesta, 03 ajuste posterior. */
export type ContabilidadSireOpportunity = '02' | '03'

export interface ContabilidadSireDifferenceDTO {
  key: string
  docType: string
  series: string
  number: string
  counterpartyDoc: string
  counterpartyName: string
  field?: string
  proposal?: string
  app?: string
  difference?: string
}

export interface ContabilidadSireComparisonDTO {
  periodId: string
  year: number
  month: number
  book: ContabilidadSireBook
  fileName: string | null
  proposalCount: number
  appCount: number
  matchedCount: number
  onlyInProposal: ContabilidadSireDifferenceDTO[]
  onlyInApp: ContabilidadSireDifferenceDTO[]
  amountMismatches: ContabilidadSireDifferenceDTO[]
  totals: {
    proposal: { taxableBase: string; igv: string; total: string }
    app: { taxableBase: string; igv: string; total: string }
  }
}

/**
 * Fila del Registro de Ventas o de Compras (fuente: GET contabilidad-ple/consulta/registro-ventas|compras).
 * Mismas filas que el PLE 14.1 / 8.1 y el SIRE: notas de crédito en negativo, notas de débito en
 * positivo, cada una con el comprobante que modifica.
 */
export interface PleRegisterRow {
  id: string
  kind: 'INVOICE' | 'CREDIT_NOTE' | 'DEBIT_NOTE'
  issueDate: string
  dueDate: string | null
  sunatDocumentCode: string
  documentTypeLabel: string
  series: string
  number: string
  fullNumber: string
  counterpartyDocType: string
  counterpartyDoc: string
  counterpartyName: string
  currencyCode: string
  exchangeRate: string | null
  taxableBase: string
  /** IGV + IPM (tributo 1000). */
  igvAmount: string
  ipmAmount: string
  totalAmount: string
  hasIgvCredit: boolean
  status: string
  statusLabel: string
  reference: {
    sunatDocumentCode: string
    documentTypeLabel: string
    issueDate: string
    series: string
    number: string
    fullNumber: string
  } | null
  detraction: { date: string; number: string } | null
}

export interface PleRegisterResponse {
  periodId: string
  year: number
  month: number
  kind: 'SALES' | 'PURCHASES'
  rows: PleRegisterRow[]
  totals: {
    count: number
    cancelled: number
    taxableBase: string
    igvAmount: string
    igvWithCredit: string
    totalAmount: string
  }
}

/** Movimiento de caja o bancos (fuente: GET contabilidad-treasury/movements). */
export interface PleTreasuryMovementRow {
  id: string
  movementDate: string
  movementType: string
  sourceType: string
  cashBoxCode: string | null
  cashBoxName: string | null
  bankCode: string | null
  bankName: string | null
  offsetAccountCode: string | null
  offsetAccountName: string | null
  /** Une las dos patas de una transferencia entre caja y bancos. */
  transferGroupId?: string | null
  currencyCode: string
  foreignAmount: string | null
  amount: string
  description: string
  originType?: string
  status?: string
}

export interface PleRegisterListResponse<T> {
  rows: T[]
  labels: Record<string, Record<string, string>>
}

export interface ContabilidadPleExportLogDTO {
  id: string
  periodId: string
  year: number
  month: number
  userId: string | null
  bookCodes: string[]
  fileCount: number
  zipHash: string
  errorCount: number
  warningCount: number
  status: string
  createdAt: string
}

export interface ContabilidadLibroMayorLineDTO {
  accountId: string
  accountCode: string
  accountName: string
  entryDate: string
  entryNumber: number
  description: string
  debit: string
  credit: string
  runningBalance: string
}

export interface ContabilidadLibroMayorAccountDTO {
  accountId: string
  accountCode: string
  accountName: string
  /** Saldo al cierre del periodo anterior (+ deudor / − acreedor). */
  openingBalance?: string
  totalDebit: string
  totalCredit: string
  /** Debe − haber del periodo. */
  periodMovement?: string
  /** Saldo final = saldo anterior + movimiento. */
  balance: string
  lines: ContabilidadLibroMayorLineDTO[]
}

/** Tramo de ingresos del año anterior (en UIT) que define los libros obligatorios. */
export const PLE_BRACKET_LABELS: Record<string, string> = {
  RER: 'Régimen Especial (RER)',
  HASTA_300_UIT: 'Hasta 300 UIT',
  DE_300_A_500_UIT: 'Más de 300 hasta 500 UIT',
  DE_500_A_1700_UIT: 'Más de 500 hasta 1,700 UIT',
  MAS_DE_1700_UIT: 'Más de 1,700 UIT',
}

export const PLE_EXPORT_STATUS_LABELS: Record<string, string> = {
  SUCCESS: 'Exitoso',
  WITH_WARNINGS: 'Con advertencias',
  BLOCKED: 'Bloqueado',
}
