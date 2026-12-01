import type {
  ClosePeriodResultDTO,
  ClosingPreviewDTO,
  FxRevaluationPostResultDTO,
  FxRevaluationPreviewDTO,
  ReopenPeriodResultDTO,
} from '../closing.types'
export interface ContabilidadClosingRepository {
  getPreview(periodId: string): Promise<ClosingPreviewDTO>
  closePeriod(periodId: string, options?: { revalueFx?: boolean }): Promise<ClosePeriodResultDTO>
  reopenPeriod(periodId: string, reason: string): Promise<ReopenPeriodResultDTO>
  previewFxRevaluation(periodId: string): Promise<FxRevaluationPreviewDTO>
  postFxRevaluation(periodId: string): Promise<FxRevaluationPostResultDTO>
}
