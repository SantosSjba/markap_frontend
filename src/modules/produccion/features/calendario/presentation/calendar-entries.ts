import type { CalendarEntry, CalendarTone } from '@shared/presentation/components/calendar/calendar.types'
import { produccionDay } from '../../../presentation/utils/produccion-dates'
import type { RouteLocationRaw } from 'vue-router'
import type {
  ProduccionCalendarFeedItem,
  ProduccionCalendarSource,
} from '../domain/calendar.types'
import { EVENT_TYPE_LABELS } from './labels'

/** El origen coincide con la fuente del feed; la leyenda permite ocultar cada una. */
export const CALENDAR_ORIGINS: { id: ProduccionCalendarSource; label: string; tone: CalendarTone }[] = [
  { id: 'MANUAL', label: 'Agenda', tone: 'brand' },
  { id: 'WO_START', label: 'Inicio de OT', tone: 'blue' },
  { id: 'WO_END', label: 'Fin de OT', tone: 'purple' },
  { id: 'DELIVERY', label: 'Entregas', tone: 'success' },
  { id: 'QUOTE_EXPIRY', label: 'Vigencia de cotización', tone: 'warning' },
  { id: 'BALANCE_DUE', label: 'Cobros pendientes', tone: 'error' },
]

const toneBySource = Object.fromEntries(CALENDAR_ORIGINS.map((o) => [o.id, o.tone])) as Record<
  ProduccionCalendarSource,
  CalendarTone
>

const timeFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** Día civil: a medianoche UTC conserva su día; si no, el día en Lima (helper del módulo). */
export { produccionDay as calendarDay } from '../../../presentation/utils/produccion-dates'

export function toCalendarEntry(item: ProduccionCalendarFeedItem): CalendarEntry {
  const subtitle = [
    item.eventType ? EVENT_TYPE_LABELS[item.eventType] : null,
    item.meta.code,
    item.meta.clientName,
  ]
    .filter(Boolean)
    .join(' · ')
  return {
    id: item.id,
    title: item.title,
    start: produccionDay(item.date),
    end: null,
    time: item.allDay ? null : timeFormatter.format(new Date(item.date)),
    tone: toneBySource[item.source] ?? 'gray',
    subtitle,
  }
}

/** Ficha a la que lleva un evento derivado (null en los manuales sin vínculo). */
export function linkTarget(item: ProduccionCalendarFeedItem): RouteLocationRaw | null {
  const { kind, id } = item.link
  if (!kind || !id) return null
  switch (kind) {
    case 'order':
      return {
        name: 'produccion-ventas-pedido-detalle',
        params: { id },
        query: item.source === 'BALANCE_DUE' ? { tab: 'pagos' } : {},
      }
    case 'workOrder':
      return { name: 'produccion-ot-detalle', params: { id } }
    case 'quotation':
      return { name: 'produccion-ventas-cotizacion-detalle', params: { id } }
    case 'delivery':
      return { name: 'produccion-ventas-entrega-detalle', params: { id } }
    default:
      return null
  }
}
