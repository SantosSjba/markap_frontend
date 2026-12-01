import { CONTABILIDAD_APP_SLUG } from '../../../config/app.constants'
export const CONTABILIDAD_PERIOD_APP_SLUG = CONTABILIDAD_APP_SLUG

export type ContabilidadPeriodStatus = 'OPEN' | 'CLOSED'

export interface ContabilidadPeriodDTO {
  id: string
  legalEntityId?: string
  year: number
  month: number
  status: ContabilidadPeriodStatus
  /** Nombre del periodo, p. ej. «Octubre 2026» (ya incluye el año). */
  label: string
  statusLabel?: string
  closedAt?: string | null
  closedBy?: string | null
  reopenedAt?: string | null
  reopenedBy?: string | null
  reopenReason?: string | null
}

export interface ContabilidadPeriodsResponse {
  year: number
  legalEntityId?: string
  periods: ContabilidadPeriodDTO[]
  monthLabels: Record<number, string>
  statusLabels?: Record<string, string>
}

export const CONTABILIDAD_PERIOD_STATUS_LABELS: Record<ContabilidadPeriodStatus, string> = {
  OPEN: 'Abierto',
  CLOSED: 'Cerrado',
}
