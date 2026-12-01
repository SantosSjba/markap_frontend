import type {
  ProduccionWorkOrderConsumption,
  ProduccionWorkOrderLine,
  ProduccionWorkOrderListItem,
  ProduccionWorkOrderStage,
  ProduccionWorkOrderStatus,
  ProposeConsumptionLine,
} from './work-orders.types'

/** Reglas puras del Taller (sin Vue): segmentos, desviación, propuesta de consumo, tablero. */

const round2 = (x: number) => Math.round(x * 100) / 100
const round4 = (x: number) => Math.round(x * 10000) / 10000

// ── Segmentos del listado ────────────────────────────────────────────────
export type WorkOrderSegment = 'all' | 'pending' | 'in-progress' | 'done'

export const WORK_ORDER_SEGMENTS: readonly { id: WorkOrderSegment; label: string; icon: string }[] = [
  { id: 'all', label: 'Todas', icon: 'lucide:list' },
  { id: 'pending', label: 'Pendientes', icon: 'lucide:circle-dashed' },
  { id: 'in-progress', label: 'En proceso', icon: 'lucide:hammer' },
  { id: 'done', label: 'Terminadas', icon: 'lucide:circle-check' },
]

/** Estados que pide cada segmento al backend («Todas» = sin filtro). */
export function segmentToStatuses(segment: WorkOrderSegment): ProduccionWorkOrderStatus[] | undefined {
  if (segment === 'pending') return ['PENDING']
  if (segment === 'in-progress') return ['IN_PROGRESS']
  if (segment === 'done') return ['COMPLETED']
  return undefined
}

/** `?status=` de rutas antiguas o enlaces → segmento (acepta un solo estado). */
export function statusQueryToSegment(status: unknown): WorkOrderSegment {
  const v = Array.isArray(status) ? status[0] : status
  if (v === 'PENDING') return 'pending'
  if (v === 'IN_PROGRESS') return 'in-progress'
  if (v === 'COMPLETED') return 'done'
  return 'all'
}

// ── Desviación de costo (real − estimado) ────────────────────────────────
export type DeviationTone = 'over' | 'under' | 'neutral'

/** Más caro que lo estimado → `over` (rojo); más barato → `under` (verde); igual/sin dato → neutral. */
export function deviationTone(deviation: number | null | undefined): DeviationTone {
  if (deviation == null || !Number.isFinite(deviation)) return 'neutral'
  const d = round2(deviation)
  if (d > 0) return 'over'
  if (d < 0) return 'under'
  return 'neutral'
}

export function deviationClass(deviation: number | null | undefined): string {
  const tone = deviationTone(deviation)
  if (tone === 'over') return 'text-error-600 dark:text-error-500'
  if (tone === 'under') return 'text-success-600 dark:text-success-500'
  return 'text-gray-500 dark:text-gray-400'
}

/** % de desviación sobre el estimado; null si no hay estimado. */
export function deviationPercent(actual: number, estimated: number): number | null {
  if (!estimated) return null
  return round2(((actual - estimated) / estimated) * 100)
}

export function formatPercentSigned(p: number | null | undefined): string {
  if (p == null || !Number.isFinite(p)) return '—'
  const v = round2(p)
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toLocaleString('es-PE', { maximumFractionDigits: 2 })} %`
}

// ── Estado y permisos de acciones ────────────────────────────────────────
export const isWorkOrderOpen = (s: ProduccionWorkOrderStatus) => s === 'PENDING' || s === 'IN_PROGRESS'
/** Consumos, horas y gastos solo con la OT en proceso. */
export const canRegisterWork = (s: ProduccionWorkOrderStatus) => s === 'IN_PROGRESS'
/** La devolución se admite en proceso o cancelada. */
export const canReturnMaterials = (s: ProduccionWorkOrderStatus) => s === 'IN_PROGRESS' || s === 'CANCELLED'
export const WORK_DISABLED_HINT = 'Disponible solo con la OT en proceso'

export function pendingStagesCount(stages: Pick<ProduccionWorkOrderStage, 'status'>[]): number {
  return stages.filter((s) => s.status !== 'DONE').length
}

/** Cantidad producida por defecto al cerrar una OT de stock: Σ cantidades de sus líneas. */
export function defaultProducedQty(lines: Pick<ProduccionWorkOrderLine, 'quantity'>[]): number {
  return round4(lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0))
}

// ── Propuesta de consumo ─────────────────────────────────────────────────
export interface ConsumptionDraft {
  materialLineId: string
  materialId: string | null
  description: string
  unit: string
  plannedQty: number
  consumedQty: number
  available: number | null
  notConsumable: boolean
  /** Texto editable (cantidad a consumir). */
  quantity: string
}

/** Precarga lo propuesto (planificado − consumido, nunca negativo); líneas sin material quedan en 0. */
export function consumptionDraftsFromProposal(lines: ProposeConsumptionLine[]): ConsumptionDraft[] {
  return lines.map((l) => {
    const proposed = l.notConsumable ? 0 : Math.max(0, round4(l.proposedQty))
    return {
      materialLineId: l.materialLineId,
      materialId: l.materialId,
      description: l.description,
      unit: l.unit,
      plannedQty: l.plannedQty,
      consumedQty: l.consumedQty,
      available: l.available,
      notConsumable: l.notConsumable || !l.materialId,
      quantity: proposed > 0 ? String(proposed) : '',
    }
  })
}

export const parseQty = (v: string | number | null | undefined): number | null => {
  if (v == null) return null
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').trim())
  return String(v).trim() === '' || !Number.isFinite(n) ? null : n
}

/** Error de una cantidad editada (vacío = no consumir). */
export function consumptionQtyError(d: ConsumptionDraft): string {
  if (d.notConsumable) return ''
  if (d.quantity.trim() === '') return ''
  const n = parseQty(d.quantity)
  if (n == null || n < 0) return 'Cantidad inválida'
  return ''
}

/** ¿Lo que se consumirá deja el stock disponible en negativo? (el backend lo permite con advertencia). */
export function exceedsAvailable(d: ConsumptionDraft): boolean {
  const n = parseQty(d.quantity)
  return n != null && n > 0 && d.available != null && n > d.available
}

/** Ítems para `consume-materials`: solo líneas con material y cantidad > 0. */
export function consumptionItems(drafts: ConsumptionDraft[]): { materialLineId: string; quantity: number }[] {
  return drafts.flatMap((d) => {
    if (d.notConsumable) return []
    const n = parseQty(d.quantity)
    return n != null && n > 0 ? [{ materialLineId: d.materialLineId, quantity: round4(n) }] : []
  })
}

// ── Devolución ───────────────────────────────────────────────────────────
export interface ReturnableMaterial {
  materialId: string
  materialCode: string
  materialName: string
  unit: string
  /** Neto consumido por la OT (consumos − devoluciones). */
  netQty: number
}

export function returnableMaterials(consumptions: ProduccionWorkOrderConsumption[]): ReturnableMaterial[] {
  const map = new Map<string, ReturnableMaterial>()
  for (const c of consumptions) {
    const cur = map.get(c.materialId) ?? {
      materialId: c.materialId,
      materialCode: c.materialCode,
      materialName: c.materialName,
      unit: c.unit,
      netQty: 0,
    }
    cur.netQty = round4(cur.netQty + c.quantity)
    map.set(c.materialId, cur)
  }
  return [...map.values()].filter((m) => m.netQty > 0)
}

export function returnQtyError(qty: string, max: number): string {
  if (qty.trim() === '') return ''
  const n = parseQty(qty)
  if (n == null || n < 0) return 'Cantidad inválida'
  if (n > max + 1e-9) return `Máximo ${max}`
  return ''
}

// ── Gastos ───────────────────────────────────────────────────────────────
/** Moneda distinta a la base exige tipo de cambio (> 0). */
export function expenseRateError(currency: string, baseCurrency: string, rate: string | number | null): string {
  if (currency === baseCurrency) return ''
  const n = parseQty(rate as string | number | null)
  return n != null && n > 0 ? '' : 'Indica el tipo de cambio del gasto'
}

export function expenseAmountBase(amount: number, currency: string, baseCurrency: string, rate: number | null): number | null {
  if (currency === baseCurrency) return round2(amount)
  if (rate == null || !(rate > 0)) return null
  return round2(amount * rate)
}

// ── Tablero ──────────────────────────────────────────────────────────────
export interface TableroColumn {
  key: string
  label: string
  kind: 'pending' | 'stage' | 'done'
  items: ProduccionWorkOrderListItem[]
}

/**
 * Columnas: Pendientes · etapas configuradas (OT en proceso según su etapa actual) · Terminadas.
 * Una OT en proceso con una etapa que ya no está configurada cae en una columna propia al final de las etapas.
 * Las canceladas no se muestran; con `doneSince`, solo las terminadas desde esa fecha.
 */
export const BOARD_DONE_DAYS = 30

export function buildTableroColumns(
  stages: { stageKey: string; label: string }[],
  rows: ProduccionWorkOrderListItem[],
  /** `YYYY-MM-DD`: las terminadas antes de esa fecha (o sin fecha) no se muestran. */
  doneSince?: string | null,
): TableroColumn[] {
  const pending: TableroColumn = { key: '__pending', label: 'Pendientes', kind: 'pending', items: [] }
  const done: TableroColumn = { key: '__done', label: 'Terminadas', kind: 'done', items: [] }
  const stageCols = stages.map<TableroColumn>((s) => ({ key: s.stageKey, label: s.label, kind: 'stage', items: [] }))
  const byKey = new Map(stageCols.map((c) => [c.key, c]))
  for (const r of rows) {
    if (r.status === 'PENDING') pending.items.push(r)
    else if (r.status === 'COMPLETED') {
      if (!doneSince || (r.completedAt != null && r.completedAt.slice(0, 10) >= doneSince)) done.items.push(r)
    }
    else if (r.status === 'IN_PROGRESS') {
      const key = r.currentStageKey ?? '__no-stage'
      let col = byKey.get(key)
      if (!col) {
        col = { key, label: r.currentStageLabel ?? 'Sin etapa', kind: 'stage', items: [] }
        byKey.set(key, col)
        stageCols.push(col)
      }
      col.items.push(r)
    }
  }
  return [pending, ...stageCols, done]
}

/** Etapa siguiente a la actual (para el texto del botón del tablero). */
export function nextStageLabel(
  stages: { stageKey: string; label: string }[],
  currentKey: string | null,
): string | null {
  const i = stages.findIndex((s) => s.stageKey === currentKey)
  if (i < 0) return null
  return stages[i + 1]?.label ?? null
}

export const clampPercent = (p: number) => Math.max(0, Math.min(100, Number(p) || 0))
