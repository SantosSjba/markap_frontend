import type { ReportPeriodParams } from '@shared/presentation/components/reports/report-period'
import type { CurrencyAmount, ProduccionReportRange } from '../../domain/reportes.types'

/** El backend acepta periodos de hasta 5 años: «Todo» se recorta a los últimos 5 años. */
export const MAX_REPORT_YEARS = 5

function shiftYears(day: string, years: number): string {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y + years, m - 1, d))
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

/** Periodo del selector → `?from&to` del backend (días de Lima, inclusivos). */
export function toReportRange(params: ReportPeriodParams): ProduccionReportRange {
  const to = params.endDate
  const minFrom = shiftYears(to, -MAX_REPORT_YEARS)
  const from = params.startDate < minFrom ? minFrom : params.startDate
  return { from: from > to ? to : from, to }
}

/** Monto de una moneda en una lista por moneda (0 si no aparece). */
export function amountIn(list: readonly CurrencyAmount[] | undefined, currency: string): number {
  return list?.find((a) => a.currency === currency)?.amount ?? 0
}

/** Monedas presentes en varias listas, en el orden PEN, USD, EUR. */
export function currenciesIn(...lists: (readonly CurrencyAmount[] | undefined)[]): string[] {
  const order = ['PEN', 'USD', 'EUR']
  const set = new Set<string>()
  for (const l of lists) for (const a of l ?? []) set.add(a.currency)
  return [...set].sort((a, b) => {
    const ia = order.indexOf(a)
    const ib = order.indexOf(b)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b)
  })
}

/**
 * Agrega una serie mensual (`YYYY-MM`) al periodo del gráfico: el mismo mes, o el año
 * cuando el detalle es anual. Solo suma valores de la misma moneda / conteos.
 */
export function valueByPeriod<T extends { month: string }>(
  monthly: readonly T[] | undefined,
  period: string,
  valueOf: (row: T) => number,
): number {
  return (monthly ?? [])
    .filter((r) => (period.length === 4 ? r.month.startsWith(period) : r.month === period))
    .reduce((acc, r) => acc + valueOf(r), 0)
}

/** Nombre de archivo del Excel: `produccion_<reporte>_<periodo>` */
export function reportFileName(report: string, periodLabel: string): string {
  return `produccion_${report}_${periodLabel.replace(/\s+/g, '_')}`
}

export const pct = (v: number | null | undefined) => (v == null ? '—' : `${Math.round(v * 10) / 10} %`)
