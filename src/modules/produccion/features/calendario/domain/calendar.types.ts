export type ProduccionCalendarSource =
  | 'MANUAL'
  | 'WO_START'
  | 'WO_END'
  | 'DELIVERY'
  | 'QUOTE_EXPIRY'
  | 'BALANCE_DUE'

export type ProduccionEventType = 'MEETING' | 'MEASUREMENT' | 'INSTALLATION' | 'DEADLINE' | 'OTHER'

export type ProduccionCalendarLinkKind = 'order' | 'workOrder' | 'quotation' | 'delivery'

export interface ProduccionCalendarFeedItem {
  /** `<SOURCE>:<entityId>`; en los manuales, el id del evento. */
  id: string
  source: ProduccionCalendarSource
  title: string
  /** ISO. A medianoche UTC = fecha sin hora. */
  date: string
  allDay: boolean
  eventType?: ProduccionEventType | null
  link: { kind: ProduccionCalendarLinkKind | null; id: string | null }
  meta: { code?: string; clientName?: string; status?: string }
}

export interface ProduccionCalendarRange {
  from: string
  to: string
}

export interface ProduccionCalendarEvent {
  id: string
  eventType: ProduccionEventType
  title: string
  description: string | null
  location: string | null
  startsAt: string
  endsAt: string | null
  allDay: boolean
  orderId: string | null
  workOrderId: string | null
  createdAt: string
  updatedAt: string
}

export interface ProduccionCalendarEventPayload {
  eventType: ProduccionEventType
  title: string
  description?: string | null
  location?: string | null
  startsAt: string
  endsAt?: string | null
  allDay: boolean
  orderId?: string | null
  workOrderId?: string | null
}
