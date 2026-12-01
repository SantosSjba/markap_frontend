/** Fecha de Producción (un solo helper del módulo). */
export {
  formatProduccionDate as formatDate,
  formatProduccionDateTime as formatDateTime,
} from '../../../presentation/utils/produccion-dates'
import { produccionDay } from '../../../presentation/utils/produccion-dates'
import type { ProduccionWorkOrderKind, ProduccionWorkOrderPriority } from '../domain/work-orders.types'

export const WO_PRIORITY_LABELS: Record<ProduccionWorkOrderPriority, string> = {
  LOW: 'Baja',
  NORMAL: 'Normal',
  HIGH: 'Alta',
  URGENT: 'Urgente',
}

export const WO_PRIORITY_OPTIONS = [
  { value: '', label: 'Todas las prioridades' },
  ...(Object.keys(WO_PRIORITY_LABELS) as ProduccionWorkOrderPriority[]).map((k) => ({ value: k, label: WO_PRIORITY_LABELS[k] })),
]

/** Tarjetas de prioridad (OptionCardGroup). */
export const WO_PRIORITY_CARDS = [
  { value: 'LOW', label: 'Baja', icon: 'lucide:arrow-down' },
  { value: 'NORMAL', label: 'Normal', icon: 'lucide:minus' },
  { value: 'HIGH', label: 'Alta', icon: 'lucide:arrow-up' },
  { value: 'URGENT', label: 'Urgente', icon: 'lucide:flame' },
]

export const WO_KIND_LABELS: Record<ProduccionWorkOrderKind, string> = {
  ORDER: 'Pedido',
  STOCK: 'Stock',
}

export const WO_KIND_OPTIONS = [
  { value: '', label: 'Pedido y stock' },
  { value: 'ORDER', label: 'De pedido' },
  { value: 'STOCK', label: 'De stock' },
]

export const STAGE_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En curso',
  DONE: 'Completada',
}

export function priorityClass(p: string): string {
  if (p === 'URGENT') return 'text-error-600 font-semibold dark:text-error-500'
  if (p === 'HIGH') return 'text-warning-600 font-medium dark:text-warning-500'
  if (p === 'LOW') return 'text-gray-400'
  return 'text-gray-600 dark:text-gray-400'
}

export const formatQty = (n: number | null | undefined) =>
  n == null ? '—' : Number(n).toLocaleString('es-PE', { maximumFractionDigits: 4 })

/** Fecha ISO → `YYYY-MM-DD` (día de Producción) para inputs de fecha. */
export const toDateInput = (iso: string | null | undefined) => (iso ? produccionDay(iso) : '')
