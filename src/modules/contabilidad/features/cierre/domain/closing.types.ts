export const CONTABILIDAD_CLOSING_APP_SLUG = 'contabilidad'

export type ClosingCheckStatus = 'ok' | 'warning' | 'error'

export interface ClosingChecklistItemDTO {
  id: string
  label: string
  status: ClosingCheckStatus
  message: string
}

export interface FxRevaluationLineDTO {
  accountId: string
  accountCode: string
  accountName: string
  currencyCode: string
  foreignBalance: string
  bookBalance: string
  /** BUY (compra) para activos, SELL (venta) para pasivos. */
  rateSide: 'BUY' | 'SELL'
  rateSideLabel: string
  rate: string
  rateDate: string
  revaluedBalance: string
  difference: string
}

export interface FxRevaluationPreviewDTO {
  periodId: string
  closingDate: string
  lines: FxRevaluationLineDTO[]
  totalGain: string
  totalLoss: string
  netDifference: string
  /** Monedas sin tipo de cambio publicado hasta la fecha de cierre. */
  missingRates: string[]
}

export interface FxRevaluationPostResultDTO extends FxRevaluationPreviewDTO {
  journalEntryId: string | null
  entryNumber: number | null
}

export type ClosingPlanEntryKind = 'DESTINO' | 'CIERRE' | 'APERTURA'

export interface ClosingPreviewDTO {
  periodId: string
  legalEntityId: string
  year: number
  month: number
  label: string
  periodStatus: string
  canClose: boolean
  /** Diciembre: incluye el cierre del ejercicio y la apertura del siguiente. */
  isAnnualClose: boolean
  checklist: ClosingChecklistItemDTO[]
  /** Meses anteriores abiertos y sin asientos que se cerrarán junto con este (vacío si hay bloqueo). */
  autoClosePeriods: { id: string; label: string }[]
  /** Meses anteriores abiertos con asientos: deben cerrarse primero. */
  blockingPeriods?: { id: string; label: string }[]
  /** Meses vacíos que se cerrarán cuando se levante el bloqueo. */
  pendingAutoClosePeriods?: { id: string; label: string }[]
  fxRevaluation: FxRevaluationPreviewDTO | null
  annualClosingPreview: {
    netIncome: string
    entries: { kind: ClosingPlanEntryKind; description: string; lineCount: number }[]
  } | null
}

export interface ClosingJournalEntryRefDTO {
  journalEntryId: string
  entryNumber: number
  entryKind: string
  description: string
  periodId: string
}

export interface ClosePeriodResultDTO {
  periodId: string
  label: string
  status: string
  closedAt: string | null
  autoClosedPeriods: { id: string; label: string }[]
  fxRevaluation: FxRevaluationPostResultDTO | null
  annualClosing: { netIncome: string; entries: ClosingJournalEntryRefDTO[] } | null
}

export interface ReopenPeriodResultDTO {
  periodId: string
  label: string
  status: string
  reopenedAt: string | null
  reopenReason: string | null
  /** Asientos de cierre/apertura revertidos al reabrir diciembre. */
  reversedEntries: ClosingJournalEntryRefDTO[]
}

/** Longitud mínima del motivo de reapertura (igual que el backend). */
export const CONTABILIDAD_REOPEN_REASON_MIN_LENGTH = 10

/** Valida el motivo de reapertura: null si es válido, o el mensaje de error. */
export function validateReopenReason(reason: string): string | null {
  const text = reason.trim()
  if (!text) return 'Indique el motivo de la reapertura'
  if (text.length < CONTABILIDAD_REOPEN_REASON_MIN_LENGTH)
    return `El motivo debe tener al menos ${CONTABILIDAD_REOPEN_REASON_MIN_LENGTH} caracteres`
  return null
}
