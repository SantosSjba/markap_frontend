import { CONTABILIDAD_FINANCIAL_APP_SLUG, type FinancialReportQuery } from './financial.types'

/** Query HTTP de un reporte financiero (omite vacíos y fechas fuera de RANGE). */
export function financialReportSearchParams(
  query: FinancialReportQuery,
  extra: Record<string, string | undefined> = {},
): URLSearchParams {
  const u = new URLSearchParams()
  u.set('applicationSlug', CONTABILIDAD_FINANCIAL_APP_SLUG)
  const values: Record<string, string | undefined> = {
    periodId: query.scope === 'RANGE' ? undefined : query.periodId,
    legalEntityId: query.legalEntityId,
    scope: query.scope,
    compare: query.compare,
    dateFrom: query.scope === 'RANGE' ? query.dateFrom : undefined,
    dateTo: query.scope === 'RANGE' ? query.dateTo : undefined,
    ...extra,
  }
  Object.entries(values).forEach(([k, v]) => {
    if (v !== undefined && v !== '') u.set(k, v)
  })
  return u
}

/** La consulta tiene lo mínimo para pedir el reporte. */
export function isFinancialQueryReady(query: FinancialReportQuery | null | undefined): boolean {
  if (!query) return false
  if (query.scope === 'RANGE') return Boolean(query.dateFrom && query.dateTo)
  return Boolean(query.periodId)
}
