import type { ContabilidadSireComparisonDTO, ContabilidadSireDifferenceDTO } from './ple.types'

/**
 * Reglas puras de Libros electrónicos: nombres oficiales de archivo PLE / SIRE,
 * diferencias de la propuesta SIRE y signo del saldo del libro mayor.
 */

export const SIRE_BOOK_CODE = { RVIE: '140400', RCE: '080400' } as const
/** Registros PLE que SIRE reemplaza para los obligados (ventas 14.x y compras 8.x). */
export const SIRE_REPLACED_PLE_CODES = ['140100', '140200', '080100', '080200', '080300'] as const

export function isReplacedBySire(bookCode: string): boolean {
  return (SIRE_REPLACED_PLE_CODES as readonly string[]).includes(bookCode)
}

export interface PleFileNameInput {
  ruc: string
  year: number
  month: number
  bookCode: string
  hasContent: boolean
  currency?: 'PEN' | 'USD'
  opportunity?: string
  operationsIndicator?: '0' | '1' | '2'
}

/** `LE` + RUC + AAAA + MM + DD(00) + libro(6) + oportunidad(2) + O + I + M + G(1) + `.txt` */
export function pleFileName(input: PleFileNameInput): string {
  const mm = String(input.month).padStart(2, '0')
  const opportunity = (input.opportunity ?? '00').padStart(2, '0')
  const o = input.operationsIndicator ?? '1'
  const i = input.hasContent ? '1' : '0'
  const m = input.currency === 'USD' ? '2' : '1'
  return `LE${input.ruc}${input.year}${mm}00${input.bookCode}${opportunity}${o}${i}${m}1.txt`
}

export interface SireFileNameInput {
  ruc: string
  year: number
  month: number
  book: 'RVIE' | 'RCE'
  opportunity: string
  hasContent: boolean
  currency?: 'PEN' | 'USD'
  correlative?: number
}

/** Nombre SIRE de 35 caracteres + `.txt`: LE+RUC+AAAA+MM+00+libro+CC+O+I+M+2+NN. */
export function sireFileName(input: SireFileNameInput): string {
  const mm = String(input.month).padStart(2, '0')
  const cc = input.opportunity.padStart(2, '0')
  const i = input.hasContent ? '1' : '0'
  const m = input.currency === 'USD' ? '2' : '1'
  const nn = String(input.correlative ?? 0).padStart(2, '0')
  return `LE${input.ruc}${input.year}${mm}00${SIRE_BOOK_CODE[input.book]}${cc}1${i}${m}2${nn}.txt`
}

export type SireDifferenceKind = 'ONLY_PROPOSAL' | 'ONLY_APP' | 'AMOUNT'

export interface SireDifferenceRow extends ContabilidadSireDifferenceDTO {
  rowKey: string
  kind: SireDifferenceKind
}

/** Une las tres listas de diferencias en una sola tabla con su tipo. */
export function flattenSireDifferences(c: ContabilidadSireComparisonDTO): SireDifferenceRow[] {
  const tag = (list: ContabilidadSireDifferenceDTO[], kind: SireDifferenceKind) =>
    list.map((d, i) => ({ ...d, kind, rowKey: `${kind}-${d.key}-${d.field ?? ''}-${i}` }))
  return [
    ...tag(c.onlyInProposal, 'ONLY_PROPOSAL'),
    ...tag(c.onlyInApp, 'ONLY_APP'),
    ...tag(c.amountMismatches, 'AMOUNT'),
  ]
}

export function sireDifferenceCount(c: ContabilidadSireComparisonDTO): number {
  return c.onlyInProposal.length + c.onlyInApp.length + c.amountMismatches.length
}

/** Saldo del mayor con su naturaleza: positivo = deudor, negativo = acreedor. */
export function balanceNature(balance: string | number): { amount: number; nature: 'Deudor' | 'Acreedor' | 'Saldado' } {
  const n = typeof balance === 'number' ? balance : Number(balance)
  const value = Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
  if (value === 0) return { amount: 0, nature: 'Saldado' }
  return { amount: Math.abs(value), nature: value > 0 ? 'Deudor' : 'Acreedor' }
}

/** Código de libro SUNAT (6 dígitos) → número de formato («140100» → «14.1»). */
export function pleFormatLabel(bookCode: string): string {
  if (!/^\d{6}$/.test(bookCode)) return bookCode
  const chapter = Number(bookCode.slice(0, 2))
  const format = Number(bookCode.slice(2, 4))
  return `${chapter}.${format}`
}

export interface RegisterTotals {
  count: number
  cancelled: number
  taxableBase: number
  igv: number
  total: number
}

/** Totales de un registro de ventas o compras (los anulados se cuentan aparte y no suman). */
export function summarizeRegister(
  rows: readonly { taxableBase: string; igvAmount: string; totalAmount: string; status: string }[],
): RegisterTotals {
  const acc: RegisterTotals = { count: 0, cancelled: 0, taxableBase: 0, igv: 0, total: 0 }
  for (const r of rows) {
    if (r.status === 'CANCELLED') {
      acc.cancelled++
      continue
    }
    acc.count++
    acc.taxableBase += Number(r.taxableBase) || 0
    acc.igv += Number(r.igvAmount) || 0
    acc.total += Number(r.totalAmount) || 0
  }
  const round = (n: number) => Math.round(n * 100) / 100
  return { ...acc, taxableBase: round(acc.taxableBase), igv: round(acc.igv), total: round(acc.total) }
}

/** Ingresos y egresos de caja o bancos (TRANSFER_IN suma, TRANSFER_OUT resta). Anulados excluidos. */
export function summarizeTreasury(
  rows: readonly { movementType: string; amount: string; status?: string }[],
): { inflow: number; outflow: number; net: number; count: number } {
  let inflow = 0
  let outflow = 0
  let count = 0
  for (const r of rows) {
    if (r.status === 'CANCELLED') continue
    count++
    const amount = Math.abs(Number(r.amount) || 0)
    if (r.movementType === 'IN' || r.movementType === 'TRANSFER_IN') inflow += amount
    else outflow += amount
  }
  const round = (n: number) => Math.round(n * 100) / 100
  return { inflow: round(inflow), outflow: round(outflow), net: round(inflow - outflow), count }
}

/** «1 nota» / «3 notas» con separador de miles (es-PE). */
export function countLabel(n: number, singular: string, plural: string): string {
  return `${n.toLocaleString('es-PE')} ${n === 1 ? singular : plural}`
}

export interface LedgerAccountMovement {
  openingBalance?: string
  totalDebit: string
  totalCredit: string
  balance: string
}

/**
 * Saldo anterior + movimiento del periodo (debe − haber) = saldo final, con signo
 * (+ deudor / − acreedor). `consistent` indica si el saldo final informado cuadra.
 */
export function ledgerAccountSummary(a: LedgerAccountMovement): {
  opening: number
  movement: number
  closing: number
  consistent: boolean
} {
  const round = (n: number) => Math.round(n * 100) / 100
  const opening = round(Number(a.openingBalance ?? 0) || 0)
  const movement = round((Number(a.totalDebit) || 0) - (Number(a.totalCredit) || 0))
  const closing = round(opening + movement)
  return { opening, movement, closing, consistent: Math.abs(closing - (Number(a.balance) || 0)) < 0.005 }
}
