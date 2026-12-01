import type { ContabilidadPeriodsResponse } from '../period.types'
export interface ContabilidadPeriodsRepository {
  /** Lista los periodos del año (no los crea). */
  list(year?: number): Promise<ContabilidadPeriodsResponse>
  /** Crea los 12 periodos del año que falten. */
  createYear(year: number): Promise<ContabilidadPeriodsResponse>
}
