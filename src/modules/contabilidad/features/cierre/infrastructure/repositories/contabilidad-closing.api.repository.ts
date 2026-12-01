import { apiClient } from '@shared/infrastructure/http/api-client'
import { CONTABILIDAD_CLOSING_APP_SLUG } from '../../domain/closing.types'
import type {
  ClosePeriodResultDTO,
  ClosingPreviewDTO,
  FxRevaluationPostResultDTO,
  FxRevaluationPreviewDTO,
  ReopenPeriodResultDTO,
} from '../../domain/closing.types'
import type { ContabilidadClosingRepository } from '../../domain/repositories/contabilidad-closing.repository'
function qs() {
  return `applicationSlug=${CONTABILIDAD_CLOSING_APP_SLUG}`
}

export const contabilidadClosingApiRepository: ContabilidadClosingRepository = {
  getPreview: (periodId) =>
    apiClient.get<ClosingPreviewDTO>(`/contabilidad-closing/${periodId}/preview?${qs()}`).then((r) => r.data),

  closePeriod: (periodId, options) =>
    apiClient
      .post<ClosePeriodResultDTO>(`/contabilidad-closing/${periodId}/close?${qs()}`, {
        revalueFx: options?.revalueFx === true,
      })
      .then((r) => r.data),

  reopenPeriod: (periodId, reason) =>
    apiClient
      .post<ReopenPeriodResultDTO>(`/contabilidad-closing/${periodId}/reopen?${qs()}`, { reason })
      .then((r) => r.data),

  previewFxRevaluation: (periodId) =>
    apiClient
      .get<FxRevaluationPreviewDTO>(`/contabilidad-closing/${periodId}/fx-revaluation?${qs()}`)
      .then((r) => r.data),

  postFxRevaluation: (periodId) =>
    apiClient
      .post<FxRevaluationPostResultDTO>(`/contabilidad-closing/${periodId}/fx-revaluation?${qs()}`)
      .then((r) => r.data),
}
