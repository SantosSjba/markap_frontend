import type { CurrencyCode } from '@shared/utils/money'

const round2 = (x: number): number => Math.round(x * 100) / 100 || 0

/** Código sin el sufijo de versión (`COT-2026-QUISPE-0001-V2` → `COT-2026-QUISPE-0001`). */
export function quotationBaseCode(code: string): string {
  return code.replace(/-V\d+$/i, '')
}

/** Fecha civil `YYYY-MM-DD` desplazada `days` días (sin zona horaria). */
export function addDaysToIsoDate(iso: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

/**
 * Precio de lista para una línea de catálogo. Nunca aplica un TC implícito:
 * - misma moneda → el precio de referencia;
 * - mueble en moneda base y cotización con TC → precio / TC;
 * - cualquier otro caso → null (el usuario lo ingresa).
 */
export function catalogPrefillPrice(input: {
  referencePrice: number
  referenceCurrency: string
  quotationCurrency: CurrencyCode
  baseCurrency: CurrencyCode
  exchangeRate: number | null
}): number | null {
  if (input.referenceCurrency === input.quotationCurrency) return round2(input.referencePrice)
  if (
    input.referenceCurrency === input.baseCurrency &&
    input.exchangeRate != null &&
    input.exchangeRate > 0
  ) {
    return round2(input.referencePrice / input.exchangeRate)
  }
  return null
}

/** Margen % de una línea: (precio en base − costo) / precio en base. Null si no se puede expresar en base. */
export function lineMarginPercent(input: {
  netUnitPrice: number
  estimatedUnitCost: number | null
  quotationCurrency: CurrencyCode
  baseCurrency: CurrencyCode
  exchangeRate: number | null
}): number | null {
  if (input.estimatedUnitCost == null) return null
  const rate = input.quotationCurrency === input.baseCurrency ? 1 : input.exchangeRate
  if (rate == null || rate <= 0) return null
  const priceBase = input.netUnitPrice * rate
  if (priceBase <= 0) return null
  return ((priceBase - input.estimatedUnitCost) / priceBase) * 100
}

/** Precio escrito en un campo de texto: '' o no numérico → null (nunca 0 implícito). Admite coma decimal. */
export function parsePriceInput(raw: string | number | null | undefined): number | null {
  if (raw == null) return null
  const text = String(raw).trim().replace(',', '.')
  if (!text) return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

/** Prefijo del motivo con que el backend marca las versiones reemplazadas al aceptar otra. */
export const SUPERSEDED_REASON_PREFIX = 'Reemplazada por'

