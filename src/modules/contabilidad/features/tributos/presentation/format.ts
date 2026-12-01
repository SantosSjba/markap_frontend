import { formatShortDate } from '@shared/utils/formatters'
import { formatMoney } from '@shared/utils/money'
import { toAmount } from '../domain/taxes.rules'

/** S/ 1,234.56 (texto o número de la API). */
export function fmtPen(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  return formatMoney(toAmount(value), 'PEN')
}

/** dd/mm/aaaa a partir de AAAA-MM-DD. */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return '—'
  return formatShortDate(value.slice(0, 10))
}

export function fmtPercent(value: string | number | null | undefined, digits = 2): string {
  const n = toAmount(value)
  return `${Number(n.toFixed(digits))}%`
}
