import type { ProduccionEventType } from '../domain/calendar.types'

export const EVENT_TYPE_LABELS: Record<ProduccionEventType, string> = {
  MEETING: 'Reunión',
  MEASUREMENT: 'Toma de medidas',
  INSTALLATION: 'Instalación',
  DEADLINE: 'Fecha límite',
  OTHER: 'Otro',
}

export const EVENT_TYPE_CARDS: { value: ProduccionEventType; label: string; description: string; icon: string }[] = [
  { value: 'MEETING', label: EVENT_TYPE_LABELS.MEETING, description: 'Con cliente o proveedor', icon: 'lucide:users' },
  { value: 'MEASUREMENT', label: EVENT_TYPE_LABELS.MEASUREMENT, description: 'Visita al ambiente', icon: 'lucide:ruler' },
  { value: 'INSTALLATION', label: EVENT_TYPE_LABELS.INSTALLATION, description: 'Montaje en obra', icon: 'lucide:hammer' },
  { value: 'DEADLINE', label: EVENT_TYPE_LABELS.DEADLINE, description: 'Hito o vencimiento', icon: 'lucide:flag' },
  { value: 'OTHER', label: EVENT_TYPE_LABELS.OTHER, description: 'Cualquier otro evento', icon: 'lucide:calendar' },
]
