/** Fecha de Producción (un solo helper del módulo). */
export {
  formatProduccionDate as formatDate,
  formatProduccionDateTime as formatDateTime,
} from '../../../presentation/utils/produccion-dates'
import { produccionStatusOptions } from '../../../presentation/constants/produccion-statuses'

export const QUOTATION_STATUS_OPTIONS = produccionStatusOptions('quotation')

export const ORDER_STATUS_OPTIONS = produccionStatusOptions('order')

export const DELIVERY_STATUS_OPTIONS = produccionStatusOptions('delivery')

export const DELIVERY_TYPE_LABELS: Record<string, string> = {
  DELIVERY: 'Despacho',
  PICKUP: 'Recojo en taller',
  INSTALLATION: 'Instalación',
}

export const DELIVERY_TYPE_OPTIONS = Object.entries(DELIVERY_TYPE_LABELS).map(([value, label]) => ({ value, label }))

export const PAYMENT_KIND_LABELS: Record<string, string> = {
  DEPOSIT: 'Adelanto',
  PARTIAL: 'A cuenta',
  BALANCE: 'Saldo',
  REFUND: 'Devolución',
}

export const PAYMENT_KIND_OPTIONS = Object.entries(PAYMENT_KIND_LABELS).map(([value, label]) => ({ value, label }))

/** `datetime-local` (YYYY-MM-DDTHH:mm) ↔ ISO que acepta el backend. */
export function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromDateTimeLocal(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}
