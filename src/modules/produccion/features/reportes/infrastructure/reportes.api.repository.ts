import type { ProduccionReportesRepository } from '../domain/repositories/reportes.repository'
import { apiClient } from '@shared/infrastructure/http/api-client'
import { PRODUCCION_APP_SLUG } from '../../../config/app.constants'
import type {
  ProduccionDashboard,
  ProduccionReportByKind,
  ProduccionReportKind,
  ProduccionReportRange,
} from '../domain/reportes.types'
const REPORTS_BASE = '/produccion-reports'
const DASHBOARD_BASE = '/produccion-dashboard'

export const produccionReportesApi: ProduccionReportesRepository = {
  getReport: <K extends ProduccionReportKind>(kind: K, range: ProduccionReportRange) =>
    apiClient
      .get<ProduccionReportByKind[K]>(`${REPORTS_BASE}/${kind}`, {
        params: { applicationSlug: PRODUCCION_APP_SLUG, from: range.from, to: range.to },
      })
      .then((r) => r.data),

  getDashboard: () =>
    apiClient
      .get<ProduccionDashboard>(DASHBOARD_BASE, { params: { applicationSlug: PRODUCCION_APP_SLUG } })
      .then((r) => r.data),
}
