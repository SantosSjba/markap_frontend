import {
  WITHHOLDING_THRESHOLD_PEN,
  type ContabilidadDetraccionDTO,
  type ContabilidadIgvSummaryDTO,
  type ContabilidadPerceptionDTO,
  type ContabilidadRetentionDTO,
  type WithholdingDirection,
  type WithholdingKind,
} from './taxes.types'

/**
 * Reglas puras de Tributos (sin Vue): nombres de periodo, montos, vínculo
 * comprobante ↔ dirección y armado de la liquidación de IGV.
 */

export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const

/** «Enero 2026» (nunca `2026-01`). */
export function formatPeriodName(year: number, month: number): string {
  const name = MONTH_NAMES_ES[month - 1]
  return name ? `${name} ${year}` : String(year)
}

/** Texto o número de la API → número (vacío o inválido = 0). */
export function toAmount(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

export function roundPen(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Importe = base × tasa %, redondeado a 2 decimales. */
export function computeWithholdingAmount(
  base: string | number | null | undefined,
  ratePercent: string | number | null | undefined,
): number {
  return roundPen((toAmount(base) * toAmount(ratePercent)) / 100)
}

/** La detracción y la retención IGV aplican a operaciones mayores a S/ 700 (total con IGV). */
export function exceedsWithholdingThreshold(
  totalWithIgv: string | number | null | undefined,
  threshold = WITHHOLDING_THRESHOLD_PEN,
): boolean {
  return toAmount(totalWithIgv) > threshold
}

/**
 * Qué comprobante se vincula según el tipo y la dirección:
 * - Detracción practicada (la empresa deposita al proveedor) → compra; sufrida (el cliente depositó) → venta.
 * - Retención practicada (la empresa retuvo al proveedor) → compra; sufrida (el cliente retuvo) → venta.
 * - Percepción practicada (la empresa percibió del cliente) → venta; sufrida (el proveedor percibió) → compra.
 */
export function invoiceSourceFor(
  kind: WithholdingKind,
  direction: WithholdingDirection,
): 'SALES' | 'PURCHASE' {
  if (kind === 'PERCEPCION') return direction === 'PRACTICED' ? 'SALES' : 'PURCHASE'
  return direction === 'PRACTICED' ? 'PURCHASE' : 'SALES'
}

export const CANCEL_REASON_MIN_LENGTH = 5

/** Mensaje de error del motivo de anulación ('' si es válido). */
export function validateCancelReason(reason: string | null | undefined): string {
  const text = (reason ?? '').trim()
  if (!text) return 'Ingrese el motivo de la anulación'
  if (text.length < CANCEL_REASON_MIN_LENGTH)
    return `El motivo debe tener al menos ${CANCEL_REASON_MIN_LENGTH} caracteres`
  return ''
}

// ------------------------------------------------------------------
// Filas unificadas de detracciones / retenciones / percepciones
// ------------------------------------------------------------------

export interface WithholdingRow {
  id: string
  kind: WithholdingKind
  direction: WithholdingDirection
  date: string
  counterpartyName: string
  counterpartyRuc: string
  invoiceFullNumber: string | null
  /** Constancia (detracción) o documento (retención). */
  reference: string | null
  typeCode: string
  typeDescription: string | null
  base: number
  ratePercent: number
  amount: number
  status: string
  journalEntryId: string | null
}

function asDirection(value: string | undefined, fallback: WithholdingDirection): WithholdingDirection {
  return value === 'SUFFERED' || value === 'PRACTICED' ? value : fallback
}

export function detraccionToRow(d: ContabilidadDetraccionDTO): WithholdingRow {
  return {
    id: d.id,
    kind: 'DETRACCION',
    direction: asDirection(d.direction, 'PRACTICED'),
    date: d.operationDate,
    counterpartyName: d.supplierName,
    counterpartyRuc: d.supplierRuc,
    invoiceFullNumber: d.invoiceFullNumber,
    reference: d.certificateNumber || null,
    typeCode: 'SPOT',
    typeDescription: d.rateDescription,
    base: toAmount(d.baseAmount),
    ratePercent: toAmount(d.ratePercent),
    amount: toAmount(d.amount),
    status: d.status,
    journalEntryId: d.journalEntryId,
  }
}

export function retentionToRow(r: ContabilidadRetentionDTO): WithholdingRow {
  return {
    id: r.id,
    kind: 'RETENCION',
    direction: asDirection(r.direction, 'PRACTICED'),
    date: r.issueDate,
    counterpartyName: r.counterpartyName,
    counterpartyRuc: r.counterpartyRuc,
    invoiceFullNumber: r.invoiceFullNumber ?? r.fullDocument,
    reference: r.fullDocument,
    typeCode: r.retentionType,
    typeDescription: null,
    base: toAmount(r.taxableBase),
    ratePercent: toAmount(r.ratePercent),
    amount: toAmount(r.amount),
    status: r.status,
    journalEntryId: r.journalEntryId,
  }
}

export function perceptionToRow(p: ContabilidadPerceptionDTO): WithholdingRow {
  return {
    id: p.id,
    kind: 'PERCEPCION',
    direction: asDirection(p.direction, 'PRACTICED'),
    date: p.issueDate,
    counterpartyName: p.customerName,
    counterpartyRuc: p.customerRuc,
    invoiceFullNumber: p.invoiceFullNumber,
    reference: null,
    typeCode: p.perceptionType,
    typeDescription: null,
    base: toAmount(p.taxableBase),
    ratePercent: toAmount(p.ratePercent),
    amount: toAmount(p.amount),
    status: p.status,
    journalEntryId: p.journalEntryId,
  }
}

export function isCancelledStatus(status: string): boolean {
  return status === 'CANCELLED' || status === 'ANNULLED' || status === 'VOIDED'
}

export interface WithholdingTotals {
  count: number
  practicedTotal: number
  sufferedTotal: number
  /** Detracciones practicadas aún no depositadas. */
  pendingTotal: number
  pendingCount: number
}

/** Totales de KPIs (las anuladas no suman). */
export function summarizeWithholdings(rows: WithholdingRow[]): WithholdingTotals {
  const totals: WithholdingTotals = {
    count: 0,
    practicedTotal: 0,
    sufferedTotal: 0,
    pendingTotal: 0,
    pendingCount: 0,
  }
  for (const row of rows) {
    if (isCancelledStatus(row.status)) continue
    totals.count++
    if (row.direction === 'PRACTICED') totals.practicedTotal += row.amount
    else totals.sufferedTotal += row.amount
    if (row.kind === 'DETRACCION' && row.direction === 'PRACTICED' && row.status === 'PENDING') {
      totals.pendingTotal += row.amount
      totals.pendingCount++
    }
  }
  totals.practicedTotal = roundPen(totals.practicedTotal)
  totals.sufferedTotal = roundPen(totals.sufferedTotal)
  totals.pendingTotal = roundPen(totals.pendingTotal)
  return totals
}

// ------------------------------------------------------------------
// Liquidación de IGV
// ------------------------------------------------------------------

export type IgvLineKey =
  | 'salesDebit'
  | 'salesCreditNotes'
  | 'netDebit'
  | 'purchaseCredit'
  | 'purchaseCreditNotes'
  | 'netCredit'
  | 'previousCredit'
  | 'taxResult'
  | 'ownTaxPayable'
  | 'perceptionsApplied'
  | 'retentionsApplied'
  | 'balanceToPay'
  | 'balanceInFavor'

export interface IgvLiquidationLine {
  key: IgvLineKey
  /** `+` suma, `-` resta, `=` resultado. */
  sign: '+' | '-' | '='
  kind: 'line' | 'subtotal' | 'total'
  amount: number
}

/**
 * Orden de la liquidación: débito neto − crédito neto − saldo a favor anterior =
 * impuesto resultante; luego se aplican percepciones y retenciones SUFRIDAS.
 * Las practicadas no entran (se declaran aparte en PDT 626 / 697).
 */
export function buildIgvLiquidationLines(s: ContabilidadIgvSummaryDTO): IgvLiquidationLine[] {
  const a = toAmount
  return [
    { key: 'salesDebit', sign: '+', kind: 'line', amount: a(s.salesDebitIgv) },
    { key: 'salesCreditNotes', sign: '-', kind: 'line', amount: a(s.salesCreditNoteIgv) },
    { key: 'netDebit', sign: '=', kind: 'subtotal', amount: a(s.netDebitIgv) },
    { key: 'purchaseCredit', sign: '+', kind: 'line', amount: a(s.purchaseCreditIgv) },
    { key: 'purchaseCreditNotes', sign: '-', kind: 'line', amount: a(s.purchaseCreditNoteIgv) },
    { key: 'netCredit', sign: '=', kind: 'subtotal', amount: a(s.netCreditIgv) },
    { key: 'previousCredit', sign: '-', kind: 'line', amount: a(s.previousCreditBalance) },
    { key: 'taxResult', sign: '=', kind: 'subtotal', amount: a(s.taxResult) },
    { key: 'ownTaxPayable', sign: '=', kind: 'subtotal', amount: a(s.ownTaxPayable) },
    { key: 'perceptionsApplied', sign: '-', kind: 'line', amount: a(s.perceptionsApplied) },
    { key: 'retentionsApplied', sign: '-', kind: 'line', amount: a(s.retentionsApplied) },
    { key: 'balanceToPay', sign: '=', kind: 'total', amount: a(s.balanceToPay) },
    { key: 'balanceInFavor', sign: '=', kind: 'total', amount: a(s.balanceInFavor) },
  ]
}

export interface IgvCarryForwardRow {
  key: 'perceptions' | 'retentions'
  previous: number
  period: number
  applied: number
  carryForward: number
}

/** Percepciones y retenciones SUFRIDAS: saldo anterior + del periodo − aplicadas = arrastre. */
export function buildIgvCarryForward(s: ContabilidadIgvSummaryDTO): IgvCarryForwardRow[] {
  return [
    {
      key: 'perceptions',
      previous: toAmount(s.previousPerceptionsBalance),
      period: toAmount(s.perceptionsIgv),
      applied: toAmount(s.perceptionsApplied),
      carryForward: toAmount(s.perceptionsCarryForward),
    },
    {
      key: 'retentions',
      previous: toAmount(s.previousRetentionsBalance),
      period: toAmount(s.retentionsIgv),
      applied: toAmount(s.retentionsApplied),
      carryForward: toAmount(s.retentionsCarryForward),
    },
  ]
}

/** Verifica que saldo anterior + periodo − aplicado = arrastre (tolerancia de 1 céntimo). */
export function carryForwardIsConsistent(row: IgvCarryForwardRow): boolean {
  return Math.abs(roundPen(row.previous + row.period - row.applied) - row.carryForward) <= 0.01
}
