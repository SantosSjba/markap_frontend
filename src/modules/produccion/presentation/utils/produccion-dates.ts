import { formatDate as formatCalendarDate, PERU_LOCALE, PERU_TIME_ZONE, toCalendarDateString } from '@shared/utils/formatters'

/**
 * Fechas de Producción. El backend guarda las fechas sin hora como medianoche UTC
 * (`YYYY-MM-DDT00:00:00.000Z`) y los instantes reales con su hora.
 */
const MIDNIGHT_UTC = /T00:00(:00(\.000)?)?Z$/

/** ¿Es una fecha sin hora? (`YYYY-MM-DD` o medianoche UTC). */
export function isDateOnly(iso: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso.trim()) || MIDNIGHT_UTC.test(iso.trim())
}

/** Día civil `YYYY-MM-DD`: a medianoche UTC conserva su día; con hora, el día en Lima. */
export function produccionDay(iso: string): string {
  return isDateOnly(iso) ? iso.trim().slice(0, 10) : toCalendarDateString(new Date(iso))
}

const timeFormatter = new Intl.DateTimeFormat(PERU_LOCALE, {
  timeZone: PERU_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Hora `HH:mm` en Lima; null si la fecha no tiene hora. */
export function produccionTime(iso: string): string | null {
  return isDateOnly(iso) ? null : timeFormatter.format(new Date(iso))
}

/** `20 nov. 2026` (día civil de Producción); `—` si no hay fecha. */
export function formatProduccionDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return formatCalendarDate(produccionDay(iso), { day: 'numeric', month: 'short', year: 'numeric' })
}

/** `20 nov. 2026, 14:30` (hora de Lima) si el valor tiene hora; si no, solo la fecha. */
export function formatProduccionDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const time = produccionTime(iso)
  return time ? `${formatProduccionDate(iso)}, ${time}` : formatProduccionDate(iso)
}
