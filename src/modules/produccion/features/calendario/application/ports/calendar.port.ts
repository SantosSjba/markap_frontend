import { createServiceKey } from '@shared/application/ports/service-key'
import type { ProduccionCalendarRepository } from '../../domain/repositories/calendar.repository'
export const produccionCalendarRepositoryKey = createServiceKey<ProduccionCalendarRepository>(
  'produccion.features.calendario.calendar',
)
