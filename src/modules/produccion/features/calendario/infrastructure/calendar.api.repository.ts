import { apiClient } from '@shared/infrastructure/http/api-client'
import { PRODUCCION_APP_SLUG } from '../../../config/app.constants'
import type { ProduccionCalendarRepository } from '../domain/repositories/calendar.repository'
import type {
  ProduccionCalendarEvent,
  ProduccionCalendarFeedItem,
} from '../domain/calendar.types'
const FEED = '/produccion-calendar'
const EVENTS = '/produccion-calendar-events'
const slugParams = () => ({ applicationSlug: PRODUCCION_APP_SLUG })

export const produccionCalendarApi: ProduccionCalendarRepository = {
  getFeed: ({ from, to }) =>
    apiClient
      .get<{ events: ProduccionCalendarFeedItem[] }>(FEED, { params: { ...slugParams(), from, to } })
      .then((r) => r.data.events),

  getEvent: (id) =>
    apiClient
      .get<ProduccionCalendarEvent>(`${EVENTS}/${encodeURIComponent(id)}`, { params: slugParams() })
      .then((r) => r.data),

  createEvent: (payload) =>
    apiClient
      .post<ProduccionCalendarEvent>(EVENTS, payload, { params: slugParams() })
      .then((r) => r.data),

  updateEvent: (id, payload) =>
    apiClient
      .patch<ProduccionCalendarEvent>(`${EVENTS}/${encodeURIComponent(id)}`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  deleteEvent: (id) =>
    apiClient
      .delete(`${EVENTS}/${encodeURIComponent(id)}`, { params: slugParams() })
      .then(() => undefined),
}
