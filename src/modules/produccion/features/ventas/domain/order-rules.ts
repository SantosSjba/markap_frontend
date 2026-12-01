import type { CurrencyCode } from '@shared/utils/money'
import type {
  OrderHeaderPayload,
  ProduccionDeliveryLine,
  ProduccionOrderDetail,
  ProduccionOrderLine,
  ProduccionOrderStatus,
  ProduccionPaymentKind,
  UpdateOrderHeaderPayload,
} from './sales.types'

const round2 = (x: number): number => Math.round(x * 100) / 100 || 0
const round4 = (x: number): number => Math.round(x * 10_000) / 10_000 || 0

/** Mismo margen que el backend (`BALANCE_EPSILON`): por debajo se considera saldado. */
export const BALANCE_EPSILON = 0.009

export const CLOSED_ORDER_STATUSES: ProduccionOrderStatus[] = ['DELIVERED', 'CANCELLED']
/** Estados en los que el backend admite programar entregas. */
export const DELIVERABLE_ORDER_STATUSES: ProduccionOrderStatus[] = ['CONFIRMED', 'IN_PRODUCTION', 'READY']

export const isOrderOpen = (status: ProduccionOrderStatus) => !CLOSED_ORDER_STATUSES.includes(status)
export const isOrderDeliverable = (status: ProduccionOrderStatus) =>
  DELIVERABLE_ORDER_STATUSES.includes(status)

export interface CurrencyAmount {
  currency: CurrencyCode
  amount: number
}

/** Lunes y domingo (YYYY-MM-DD) de la semana de `today` (fecha civil). */
export function weekRange(today: string): { from: string; to: string } {
  const [y = 1970, m = 1, d = 1] = today.slice(0, 10).split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const offset = (date.getUTCDay() + 6) % 7 // lunes = 0
  const monday = new Date(Date.UTC(y, m - 1, d - offset))
  const sunday = new Date(Date.UTC(y, m - 1, d - offset + 6))
  return { from: monday.toISOString().slice(0, 10), to: sunday.toISOString().slice(0, 10) }
}

/** Campos de cabecera que realmente cambiaron (el PATCH envía solo esos). */
export function diffOrderHeader(
  order: Pick<
    ProduccionOrderDetail,
    'clientId' | 'currency' | 'exchangeRate' | 'igvEnabled' | 'depositPercent' | 'promisedDeliveryAt' | 'notes'
  >,
  next: OrderHeaderPayload,
): UpdateOrderHeaderPayload {
  const out: UpdateOrderHeaderPayload = {}
  if (next.clientId !== order.clientId) out.clientId = next.clientId
  if (next.currency !== undefined && next.currency !== order.currency) out.currency = next.currency
  if (next.exchangeRate !== undefined && (next.exchangeRate ?? null) !== (order.exchangeRate ?? null))
    out.exchangeRate = next.exchangeRate
  if (next.igvEnabled != null && next.igvEnabled !== order.igvEnabled) out.igvEnabled = next.igvEnabled
  if (next.depositPercent != null && next.depositPercent !== order.depositPercent)
    out.depositPercent = next.depositPercent
  if (
    next.promisedDeliveryAt !== undefined &&
    (next.promisedDeliveryAt ?? null) !== (order.promisedDeliveryAt?.slice(0, 10) ?? null)
  )
    out.promisedDeliveryAt = next.promisedDeliveryAt
  if (next.notes !== undefined && (next.notes ?? null) !== (order.notes ?? null)) out.notes = next.notes
  return out
}

/**
 * Monto sugerido al abrir el formulario de pago:
 * - DEPOSIT sin adelanto todavía → adelanto sugerido − cobrado;
 * - BALANCE → pendiente;
 * - REFUND → cobro neto;
 * - otro caso → null (el usuario lo escribe).
 */
export function paymentPrefill(
  kind: ProduccionPaymentKind,
  o: { suggestedDeposit: number; paid: number; pending: number; hasDeposit: boolean },
): number | null {
  let v: number | null = null
  if (kind === 'DEPOSIT' && !o.hasDeposit) v = round2(o.suggestedDeposit - o.paid)
  if (kind === 'BALANCE') v = round2(o.pending)
  if (kind === 'REFUND') v = round2(o.paid)
  return v != null && v > BALANCE_EPSILON ? v : null
}

/** Tipo de pago por defecto: devolución en cancelados, adelanto si aún no hay, si no a cuenta. */
export function defaultPaymentKind(o: { status: ProduccionOrderStatus; hasDeposit: boolean }): ProduccionPaymentKind {
  if (o.status === 'CANCELLED') return 'REFUND'
  if (o.status === 'DELIVERED') return 'BALANCE'
  return o.hasDeposit ? 'PARTIAL' : 'DEPOSIT'
}

const NORMAL_PAYMENT_KINDS: ProduccionPaymentKind[] = ['DEPOSIT', 'PARTIAL', 'BALANCE']

/**
 * Tipos de pago que admite el pedido:
 * - cancelado → solo devolución (si hay cobro neto);
 * - entregado → cobros normales solo si queda saldo, devolución si hay cobro neto;
 * - abierto → cobros normales y devolución si hay cobro neto.
 */
export function allowedPaymentKinds(o: {
  status: ProduccionOrderStatus
  balance: { paid: number; pending: number }
}): ProduccionPaymentKind[] {
  const refund: ProduccionPaymentKind[] = o.balance.paid > BALANCE_EPSILON ? ['REFUND'] : []
  if (o.status === 'CANCELLED') return refund
  if (o.status === 'DELIVERED') return [...(o.balance.pending > BALANCE_EPSILON ? NORMAL_PAYMENT_KINDS : []), ...refund]
  return [...NORMAL_PAYMENT_KINDS, ...refund]
}

/** Error del monto de un pago ('' si es válido). La devolución no supera el cobro neto. */
export function paymentAmountError(
  amount: number | null,
  kind: ProduccionPaymentKind,
  netPaid: number,
): string {
  if (amount == null) return 'Ingrese el monto'
  if (!(amount > 0)) return 'El monto debe ser mayor que 0'
  if (kind === 'REFUND' && amount > round2(netPaid) + 1e-9) return 'La devolución no puede superar lo cobrado'
  return ''
}

export interface DeliveryLineDraft {
  orderLineId: string
  description: string
  furnitureCode: string
  fromStock: boolean
  ordered: number
  /** Máximo que se puede programar en esta entrega. */
  max: number
  quantity: number | ''
}

/**
 * Filas del formulario de entrega a partir de las líneas del pedido.
 * - Alta: cantidad = pendiente y máximo = pendiente.
 * - Edición: el backend revalida sin contar la propia entrega, así que el máximo es
 *   pendiente + lo que ya tenía esta entrega, y la cantidad es la actual.
 */
export function deliveryLineDrafts(
  orderLines: Pick<
    ProduccionOrderLine,
    'id' | 'description' | 'furnitureCode' | 'fromStock' | 'quantity' | 'pendingQty' | 'sortOrder'
  >[],
  existing?: Pick<ProduccionDeliveryLine, 'orderLineId' | 'quantity'>[],
  /** Filas que el usuario ya editó: al refrescar el pedido se recalcula el máximo y se conserva su cantidad. */
  previous?: DeliveryLineDraft[],
): DeliveryLineDraft[] {
  const typed = new Map((previous ?? []).map((r) => [r.orderLineId, r.quantity]))
  const own = new Map((existing ?? []).map((l) => [l.orderLineId, l.quantity]))
  return [...orderLines]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((l) => {
      const mine = own.get(l.id) ?? 0
      const max = round4(l.pendingQty + mine)
      return {
        orderLineId: l.id,
        description: l.description,
        furnitureCode: l.furnitureCode,
        fromStock: l.fromStock,
        ordered: l.quantity,
        max,
        quantity: typed.has(l.id) ? typed.get(l.id)! : existing ? mine : max,
      }
    })
}

/** Valida las cantidades de una entrega: 0 ≤ cantidad ≤ máximo y al menos una > 0. */
export function validateDeliveryLines(rows: DeliveryLineDraft[]): {
  lineErrors: Record<string, string>
  error: string
  lines: { orderLineId: string; quantity: number }[]
} {
  const lineErrors: Record<string, string> = {}
  const lines: { orderLineId: string; quantity: number }[] = []
  for (const r of rows) {
    const q = r.quantity === '' ? 0 : Number(r.quantity)
    if (!Number.isFinite(q) || q < 0) lineErrors[r.orderLineId] = 'No puede ser negativa'
    else if (q > r.max + 1e-9) lineErrors[r.orderLineId] = `Máximo ${r.max}`
    else if (q > 0) lines.push({ orderLineId: r.orderLineId, quantity: round4(q) })
  }
  const error =
    !Object.keys(lineErrors).length && !lines.length ? 'Indique al menos un mueble con cantidad mayor que 0' : ''
  return { lineErrors, error, lines }
}

/** Cuerpo extra de los 409 «de decisión» del backend (cancelar pedido / entregar con saldo). */
export interface DecisionRequiredPayload {
  requiresRefundDecision?: boolean
  requiresBalanceOverride?: boolean
  paid?: number
  pending?: number
  currency?: CurrencyCode
  message?: string
}

/** Lee el cuerpo de un 409 de decisión desde un error de Axios (o null si no lo es). */
export function readDecisionRequired(error: unknown): DecisionRequiredPayload | null {
  if (!error || typeof error !== 'object') return null
  const response = (error as { response?: { status?: number; data?: unknown } }).response
  if (!response || response.status !== 409) return null
  const data = response.data
  if (!data || typeof data !== 'object') return null
  const d = data as DecisionRequiredPayload
  return d.requiresRefundDecision || d.requiresBalanceOverride ? d : null
}

/** Pedido abierto con saldo por cobrar (para avisar al marcar una entrega). */
export const hasPendingBalance = (pending: number) => pending > BALANCE_EPSILON
