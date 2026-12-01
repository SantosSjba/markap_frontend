export type ProduccionStatusKind =
  | 'quotation'
  | 'order'
  | 'workOrder'
  | 'purchaseOrder'
  | 'delivery'
  | 'payment'

export type ProduccionStatusTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'primary'

export interface ProduccionStatusMeta {
  label: string
  tone: ProduccionStatusTone
}

export const PRODUCCION_STATUS_META: Record<ProduccionStatusKind, Record<string, ProduccionStatusMeta>> = {
  quotation: {
    DRAFT: { label: 'Borrador', tone: 'neutral' },
    SENT: { label: 'Enviada', tone: 'info' },
    ACCEPTED: { label: 'Aceptada', tone: 'success' },
    REJECTED: { label: 'Rechazada', tone: 'danger' },
    EXPIRED: { label: 'Vencida', tone: 'warning' },
  },
  order: {
    PENDING: { label: 'Pendiente', tone: 'warning' },
    CONFIRMED: { label: 'Confirmado', tone: 'info' },
    IN_PRODUCTION: { label: 'En producción', tone: 'primary' },
    READY: { label: 'Listo', tone: 'success' },
    DELIVERED: { label: 'Entregado', tone: 'success' },
    CANCELLED: { label: 'Cancelado', tone: 'danger' },
  },
  workOrder: {
    PENDING: { label: 'Pendiente', tone: 'neutral' },
    IN_PROGRESS: { label: 'En proceso', tone: 'info' },
    COMPLETED: { label: 'Terminada', tone: 'success' },
    CANCELLED: { label: 'Cancelada', tone: 'danger' },
  },
  purchaseOrder: {
    DRAFT: { label: 'Borrador', tone: 'neutral' },
    SENT: { label: 'Enviada', tone: 'info' },
    PARTIAL: { label: 'Recibida parcial', tone: 'warning' },
    RECEIVED: { label: 'Recibida', tone: 'success' },
    CANCELLED: { label: 'Cancelada', tone: 'danger' },
  },
  delivery: {
    SCHEDULED: { label: 'Programada', tone: 'info' },
    DELIVERED: { label: 'Entregada', tone: 'success' },
    CANCELLED: { label: 'Cancelada', tone: 'danger' },
  },
  payment: {
    PAID: { label: 'Pagado', tone: 'success' },
    VOID: { label: 'Anulado', tone: 'neutral' },
  },
}

export function produccionStatusMeta(kind: ProduccionStatusKind, status: string): ProduccionStatusMeta {
  return PRODUCCION_STATUS_META[kind][status] ?? { label: status, tone: 'neutral' }
}

export function produccionStatusLabels(kind: ProduccionStatusKind): Record<string, string> {
  return Object.fromEntries(Object.entries(PRODUCCION_STATUS_META[kind]).map(([k, v]) => [k, v.label]))
}

export function produccionStatusOptions(kind: ProduccionStatusKind) {
  return [
    { value: '', label: 'Todos los estados' },
    ...Object.entries(PRODUCCION_STATUS_META[kind]).map(([value, v]) => ({ value, label: v.label })),
  ]
}
