import { formatDateTime, formatShortDate } from '@shared/utils/formatters'

/**
 * Formatos visibles de Contabilidad: fechas dd/mm/aaaa, importes con separador de miles,
 * tipos de cambio con 3 decimales y nombres de periodo («Octubre 2026»).
 */

export const CONTABILIDAD_MONTH_NAMES = [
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

/** Nombre del mes (1–12). */
export function monthName(month: number): string {
  return CONTABILIDAD_MONTH_NAMES[month - 1] ?? String(month)
}

/** «Octubre 2026». */
export function periodName(year: number, month: number): string {
  return `${monthName(month)} ${year}`
}

/** Fecha civil (AAAA-MM-DD o ISO) → dd/mm/aaaa. Vacío → «—». */
export function formatContabilidadDate(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return formatShortDate(value)
}

/** Fecha y hora (timestamps) → dd/mm/aaaa hh:mm en Lima. Vacío → «—». */
export function formatContabilidadDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return formatDateTime(value)
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/** Importe con separador de miles y 2 decimales, sin símbolo (1,234.50). */
export function formatAmount(value: number | string | null | undefined): string {
  const n = toNumber(value)
  if (n === null) return '—'
  return n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Tipo de cambio con 3 decimales (SBS). */
export function formatRate(value: number | string | null | undefined): string {
  const n = toNumber(value)
  if (n === null) return '—'
  return n.toLocaleString('es-PE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

/** Primer valor de texto de un parámetro de la URL (`?tab=`). */
export function queryString(v: unknown): string {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}
