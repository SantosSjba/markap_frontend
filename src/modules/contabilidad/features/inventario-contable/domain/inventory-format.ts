import { PERU_LOCALE } from '@shared/utils/formatters'

/**
 * Formato del inventario permanente: cantidades según la unidad (las unidades contables
 * como UN o CJ no muestran 4 decimales), costos unitarios y reglas de anulación.
 */

/** Unidades que se cuentan (piezas): sin decimales salvo que existan. */
const COUNT_UNITS = new Set(['UN', 'UND', 'UNIDAD', 'NIU', 'PZA', 'PZ', 'CJ', 'CAJA', 'BX', 'JGO', 'PAR', 'DOC', 'PQ', 'ROL', 'BOL'])

export function isCountUnit(unit: string | null | undefined): boolean {
  return COUNT_UNITS.has((unit ?? '').trim().toUpperCase())
}

function toNumber(value: string | number | null | undefined): number | null {
  if (value == null || value === '') return null
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/**
 * Cantidad con decimales según la unidad: «12 UN», «12.5 UN», «12.50 KG», «0.125 KG».
 * Unidades de conteo: hasta 2 decimales (sin ceros sobrantes). Medidas (kg, m, l…): 2 a 4.
 */
export function formatQuantity(
  value: string | number | null | undefined,
  unit?: string | null,
  opts: { withUnit?: boolean } = {},
): string {
  const n = toNumber(value)
  if (n == null) return '—'
  const count = isCountUnit(unit)
  const text = new Intl.NumberFormat(PERU_LOCALE, {
    minimumFractionDigits: count ? 0 : 2,
    maximumFractionDigits: count ? 2 : 4,
  }).format(n)
  return opts.withUnit === false || !unit ? text : `${text} ${unit.trim().toUpperCase()}`
}

/** Costo unitario: «S/ 12.50», hasta 4 decimales si el costo los tiene («S/ 0.1235»). */
export function formatUnitCost(value: string | number | null | undefined): string {
  const n = toNumber(value)
  if (n == null) return '—'
  const text = new Intl.NumberFormat(PERU_LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(n)
  return `S/ ${text}`
}

/** Monto en soles: «S/ 1,234.56» */
export function formatInventoryAmount(value: string | number | null | undefined): string {
  const n = toNumber(value)
  if (n == null) return '—'
  return `S/ ${new Intl.NumberFormat(PERU_LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}`
}

/** Hay diferencia contable relevante (más de medio céntimo) */
export function hasDifference(value: string | number | null | undefined): boolean {
  return Math.abs(toNumber(value) ?? 0) >= 0.005
}

/** «F001-123» o «—» */
export function documentLabel(series: string | null | undefined, number: string | null | undefined): string {
  const s = series?.trim()
  const n = number?.trim()
  if (!s && !n) return '—'
  return [s, n].filter(Boolean).join('-')
}

interface MovementLike {
  id: string
  itemId: string
  status: string
  movementDate: string
  createdAt: string
}

/**
 * Ids de los movimientos que se pueden anular: solo el último movimiento vigente de cada ítem
 * (por fecha y, a igual fecha, por registro), porque anular uno anterior cambiaría el costo
 * de los posteriores.
 */
export function annullableMovementIds(movements: MovementLike[]): Set<string> {
  const latest = new Map<string, MovementLike>()
  for (const m of movements) {
    if (m.status !== 'ACTIVE') continue
    const cur = latest.get(m.itemId)
    const key = `${m.movementDate.slice(0, 10)}|${m.createdAt}`
    const curKey = cur ? `${cur.movementDate.slice(0, 10)}|${cur.createdAt}` : ''
    if (!cur || key > curKey) latest.set(m.itemId, m)
  }
  return new Set([...latest.values()].map((m) => m.id))
}
