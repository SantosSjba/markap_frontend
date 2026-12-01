import type { ContabilidadAccountDTO } from '../../plan-cuentas/domain/account.types'
import type { JournalLineFormRow } from './journal.types'
import { convertForeignToPen, FUNCTIONAL_CURRENCY } from '../../../domain/currency'
export function formatPen(amount: number | string | null | undefined): string {
  if (amount == null || amount === '') return '—'
  const n = typeof amount === 'number' ? amount : Number(String(amount).replace(',', '.'))
  if (!Number.isFinite(n)) return '—'
  return `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Valor de un campo de importe: los inputs pueden emitir texto o número (type="number"). */
export type AmountInput = string | number | null | undefined

/** Texto normalizado del importe ('' si está vacío). Acepta «1,234.50», «1234,5» y números. */
export function amountText(value: AmountInput): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  return String(value).trim()
}

/**
 * Convierte el importe ingresado a número con 2 decimales.
 * Vacío → 0; texto no numérico o negativo → NaN. Acepta coma decimal y separador de miles.
 */
export function parsePenInput(value: AmountInput): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return NaN
    return Math.round(value * 100) / 100
  }
  const raw = amountText(value).replace(/\s/g, '')
  if (!raw) return 0
  let normalized = raw
  if (raw.includes(',') && raw.includes('.')) {
    // «1,234.50» → separador de miles «,»; «1.234,50» → separador de miles «.»
    normalized =
      raw.lastIndexOf('.') > raw.lastIndexOf(',')
        ? raw.replace(/,/g, '')
        : raw.replace(/\./g, '').replace(',', '.')
  } else if (raw.includes(',')) {
    normalized = raw.replace(',', '.')
  }
  const n = Number(normalized)
  if (!Number.isFinite(n) || n < 0) return NaN
  return Math.round(n * 100) / 100
}

/** true si el campo tiene un importe mayor que cero. */
export function hasAmount(value: AmountInput): boolean {
  const n = parsePenInput(value)
  return Number.isFinite(n) && n > 0
}

export function roundPen(value: number): number {
  return Math.round(value * 100) / 100
}

/** Cuadrado solo si hay importes (total > 0) y Debe = Haber. */
export function isJournalBalanced(totalDebit: number, totalCredit: number): boolean {
  if (!(roundPen(totalDebit) > 0) || !(roundPen(totalCredit) > 0)) return false
  return Math.abs(roundPen(totalDebit) - roundPen(totalCredit)) < 0.005
}

export type JournalBalanceState = 'empty' | 'balanced' | 'unbalanced'

/** Estado del cuadre: vacío (sin importes), cuadrado o descuadrado. */
export function journalBalanceState(totalDebit: number, totalCredit: number): JournalBalanceState {
  if (roundPen(totalDebit) <= 0 && roundPen(totalCredit) <= 0) return 'empty'
  return isJournalBalanced(totalDebit, totalCredit) ? 'balanced' : 'unbalanced'
}

/** Diferencia absoluta Debe − Haber, redondeada. */
export function journalDifference(totalDebit: number, totalCredit: number): number {
  return roundPen(Math.abs(roundPen(totalDebit) - roundPen(totalCredit)))
}

export function sumLineAmounts(lines: JournalLineFormRow[]) {
  let totalDebit = 0
  let totalCredit = 0
  for (const line of lines) {
    const debit = parsePenInput(line.debit)
    const credit = parsePenInput(line.credit)
    if (!Number.isNaN(debit)) totalDebit += debit
    if (!Number.isNaN(credit)) totalCredit += credit
  }
  return { totalDebit: roundPen(totalDebit), totalCredit: roundPen(totalCredit) }
}

export function flattenMovementAccounts(tree: ContabilidadAccountDTO[]) {
  const options: { value: string; label: string }[] = []
  const walk = (nodes: ContabilidadAccountDTO[]) => {
    for (const node of nodes) {
      if (node.isMovement && node.isActive) {
        options.push({ value: node.id, label: `${node.code} — ${node.name}` })
      }
      if (node.children?.length) walk(node.children)
    }
  }
  walk(tree)
  return options
}

export function newJournalLineRow(): JournalLineFormRow {
  return {
    key: crypto.randomUUID(),
    accountId: '',
    debit: '',
    credit: '',
    foreignCurrency: '',
    foreignAmount: '',
    exchangeRate: '',
    costCenterId: '',
    auxiliaryRuc: '',
    auxiliaryDoc: '',
    description: '',
  }
}

export function applyForeignToPenLine(line: JournalLineFormRow) {
  const currency = amountText(line.foreignCurrency).toUpperCase()
  if (!currency || currency === FUNCTIONAL_CURRENCY) return
  const foreign = parsePenInput(line.foreignAmount)
  const rate = parseRateInput(line.exchangeRate)
  if (!Number.isFinite(foreign) || foreign <= 0 || !Number.isFinite(rate) || rate <= 0) return
  const pen = convertForeignToPen(foreign, rate).toFixed(2)
  if (hasAmount(line.credit) && !hasAmount(line.debit)) line.credit = pen
  else line.debit = pen
}

/** Tipo de cambio ingresado (3 decimales SBS; se aceptan hasta 6). Vacío → NaN. */
export function parseRateInput(value: AmountInput): number {
  const raw = amountText(value).replace(',', '.')
  if (!raw) return NaN
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : NaN
}

export function linesToBody(lines: JournalLineFormRow[]) {
  return lines.map((line) => {
    const currency = amountText(line.foreignCurrency).toUpperCase()
    const hasForeign = Boolean(
      currency && currency !== FUNCTIONAL_CURRENCY && hasAmount(line.foreignAmount),
    )
    const rate = parseRateInput(line.exchangeRate)
    const debit = parsePenInput(line.debit)
    const credit = parsePenInput(line.credit)
    return {
      accountId: line.accountId,
      debit: Number.isFinite(debit) ? debit : 0,
      credit: Number.isFinite(credit) ? credit : 0,
      foreignCurrency: hasForeign ? currency : null,
      foreignAmount: hasForeign ? parsePenInput(line.foreignAmount) : null,
      exchangeRate: hasForeign && Number.isFinite(rate) ? rate : null,
      costCenterId: line.costCenterId || null,
      auxiliaryRuc: amountText(line.auxiliaryRuc) || null,
      auxiliaryDoc: amountText(line.auxiliaryDoc) || null,
      description: amountText(line.description) || null,
    }
  })
}

export function linesFromDetail(
  lines: {
    accountId: string
    debit: string
    credit: string
    foreignCurrency: string | null
    foreignAmount: string | null
    exchangeRate: string | null
    costCenterId: string | null
    auxiliaryRuc: string | null
    auxiliaryDoc: string | null
    description: string | null
  }[],
): JournalLineFormRow[] {
  return lines.map((line) => ({
    key: crypto.randomUUID(),
    accountId: line.accountId,
    debit: Number(line.debit) > 0 ? line.debit : '',
    credit: Number(line.credit) > 0 ? line.credit : '',
    foreignCurrency: line.foreignCurrency ?? '',
    foreignAmount: line.foreignAmount ?? '',
    exchangeRate: line.exchangeRate ?? '',
    costCenterId: line.costCenterId ?? '',
    auxiliaryRuc: line.auxiliaryRuc ?? '',
    auxiliaryDoc: line.auxiliaryDoc ?? '',
    description: line.description ?? '',
  }))
}

export function journalStatusVariant(status: string): 'success' | 'warning' | 'neutral' | 'error' {
  if (status === 'POSTED') return 'success'
  if (status === 'DRAFT') return 'warning'
  if (status === 'REVERSED') return 'neutral'
  return 'neutral'
}

/** Último día del periodo (AAAA-MM-DD). */
export function periodLastDay(year: number, month: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`
}

/** true si la fecha AAAA-MM-DD cae en el mes del periodo. */
export function isDateInPeriod(date: string, year: number, month: number): boolean {
  const m = /^(\d{4})-(\d{2})-\d{2}/.exec(date ?? '')
  return Boolean(m && Number(m[1]) === year && Number(m[2]) === month)
}

/**
 * Fecha sugerida para un asiento nuevo: hoy si cae en el periodo; si el periodo ya pasó,
 * su último día; si es futuro, su primer día.
 */
export function defaultEntryDate(year: number, month: number, today: string): string {
  if (isDateInPeriod(today, year, month)) return today
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  return today < first ? first : periodLastDay(year, month)
}
