import type {
  ProduccionCalendarEvent,
  ProduccionCalendarEventPayload,
  ProduccionCalendarFeedItem,
  ProduccionCalendarRange,
} from '../calendar.types'
export interface ProduccionCalendarRepository {
  getFeed: (range: ProduccionCalendarRange) => Promise<ProduccionCalendarFeedItem[]>
  getEvent: (id: string) => Promise<ProduccionCalendarEvent>
  createEvent: (payload: ProduccionCalendarEventPayload) => Promise<ProduccionCalendarEvent>
  updateEvent: (
    id: string,
    payload: Partial<ProduccionCalendarEventPayload>,
  ) => Promise<ProduccionCalendarEvent>
  deleteEvent: (id: string) => Promise<undefined>
}
