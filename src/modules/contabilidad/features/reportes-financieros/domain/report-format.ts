import { formatCurrency, PERU_LOCALE } from '@shared/utils/formatters'
import type { FinancialRatioUnit } from './reports.types'
import type { FinancialReportScope } from './financial.types'

/**
 * Formato de los reportes financieros: montos con separador de miles, unidades de los ratios
 * y textos de periodo («Octubre 2026», «Al 31 de octubre de 2026»). Funciones puras (probadas).
 */

export const MONTH_LABELS = [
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

/** Texto o número del backend → número (null si está vacío o no es válido). */
export function toAmount(value: string | number | null | undefined): number | null {
  if (value == null || value === '') return null
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/** «S/ 1,234.56» (negativos «S/ -1,234.56»); «—» si no hay valor. */
export function formatPen(value: string | number | null | undefined): string {
  const n = toAmount(value)
  return n == null ? '—' : formatCurrency(n, 'PEN')
}

/**
 * Monto en un estado financiero (la columna ya dice «S/»): «1,234.56» y negativos entre
 * paréntesis «(1,234.56)», como se presentan costos y gastos.
 */
export function formatStatementAmount(value: string | number | null | undefined): string {
  const n = toAmount(value)
  if (n == null) return '—'
  const abs = new Intl.NumberFormat(PERU_LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n))
  return n < -0.004 ? `(${abs})` : abs
}

export function isNegativeAmount(value: string | number | null | undefined): boolean {
  const n = toAmount(value)
  return n != null && n < -0.004
}

const UNIT_SUFFIX: Record<FinancialRatioUnit, string> = {
  ratio: '',
  percent: ' %',
  times: ' veces',
  days: ' días',
}

/** Valor de un ratio con su unidad: «1.25», «12.50 %», «3.20 veces», «45 días». */
export function formatRatioValue(
  unit: FinancialRatioUnit,
  value: string | number | null | undefined,
): string {
  const n = toAmount(value)
  if (n == null) return '—'
  if (unit === 'days') {
    const days = Math.round(n)
    return `${new Intl.NumberFormat(PERU_LOCALE).format(days)} ${Math.abs(days) === 1 ? 'día' : 'días'}`
  }
  const text = new Intl.NumberFormat(PERU_LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
  if (unit === 'times' && Math.abs(n) === 1) return `${text} vez`
  return `${text}${UNIT_SUFFIX[unit] ?? ''}`
}

/** Nombre de la unidad para ayudas y exportes */
export const RATIO_UNIT_LABELS: Record<FinancialRatioUnit, string> = {
  ratio: 'Índice',
  percent: 'Porcentaje',
  times: 'Veces',
  days: 'Días',
}

/** AAAA-MM-DD → dd/mm/aaaa */
export function formatDmy(value: string | null | undefined): string {
  const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'
}

/** «Octubre 2026» */
export function periodLabel(year: number, month: number): string {
  return `${MONTH_LABELS[month - 1] ?? ''} ${year}`.trim()
}

/** AAAA-MM-DD → «Al 31 de octubre de 2026» (fecha de corte del balance) */
export function asOfLabel(value: string | null | undefined): string {
  const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return ''
  const month = MONTH_LABELS[Number(m[2]) - 1]?.toLowerCase() ?? ''
  return `Al ${Number(m[3])} de ${month} de ${m[1]}`
}

/** Último día del mes en AAAA-MM-DD */
export function lastDayOfMonth(year: number, month: number): string {
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Modo del selector compartido de periodo (ReportPeriodPicker). */
export type ReportPickerMode = 'year' | 'month' | 'range' | 'all'

/** Desde cuándo cuenta «Todo» en los estados financieros. */
export const ALL_TIME_START = '2000-01-01'

export interface ResolvedReportWindow {
  scope: FinancialReportScope
  /** Mes ancla para PERIOD y YTD (resolver el periodo contable). */
  year: number
  month: number
  dateFrom?: string
  dateTo?: string
}

/**
 * Traduce el selector compartido de periodo a la consulta contable:
 * - «Por mes» → el mes (PERIOD).
 * - «Por año» → acumulado del año (YTD) hasta el mes de referencia si es el año en curso,
 *   o hasta diciembre si es un año anterior.
 * - «Rango de fechas» → RANGE (por defecto del 1 de enero del año a hoy).
 * - «Todo» → RANGE desde el inicio hasta hoy.
 * `reference` es el periodo activo (año y mes) y `today` la fecha de hoy (AAAA-MM-DD).
 */
export function resolveReportWindow(
  mode: ReportPickerMode,
  picked: { year: number; month: number; startDate?: string; endDate?: string },
  reference: { year: number; month: number },
  today: string,
): ResolvedReportWindow {
  if (mode === 'month') return { scope: 'PERIOD', year: picked.year, month: picked.month }
  if (mode === 'year') {
    const month =
      picked.year === reference.year ? reference.month : picked.year < reference.year ? 12 : 1
    return { scope: 'YTD', year: picked.year, month }
  }
  const dateFrom = mode === 'all' ? ALL_TIME_START : picked.startDate || `${picked.year}-01-01`
  const dateTo = mode === 'all' ? today : picked.endDate || today
  return {
    scope: 'RANGE',
    year: Number(dateTo.slice(0, 4)),
    month: Number(dateTo.slice(5, 7)),
    dateFrom,
    dateTo,
  }
}

/** Nombre de archivo de un exporte hecho en el navegador: «analisis-financiero-octubre-2026.xlsx» */
export function reportFileName(base: string, label: string, ext = 'xlsx'): string {
  const slug = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base}${slug ? `-${slug}` : ''}.${ext}`
}

/**
 * Subtítulo de un reporte a partir de la selección resuelta por el backend:
 * «Octubre 2026 · comparado con Septiembre 2026». Con `asOf` (balance) el periodo se
 * expresa como fecha de corte: «Al 31 de octubre de 2026 · comparado con Al 30 de…».
 */
export function selectionSubtitle(
  selection: {
    current: { label: string; dateTo: string }
    prior: { label: string; dateTo: string } | null
  } | null | undefined,
  opts: { asOf?: boolean; entityName?: string } = {},
): string {
  if (!selection) return ''
  const name = (w: { label: string; dateTo: string }) =>
    opts.asOf ? asOfLabel(w.dateTo) : w.label
  const parts = [name(selection.current)]
  if (selection.prior) {
    const prior = name(selection.prior)
    parts.push(`comparado con ${opts.asOf ? prior.charAt(0).toLowerCase() + prior.slice(1) : prior}`)
  }
  if (opts.entityName) parts.push(opts.entityName)
  return parts.join(' · ')
}
