import type {
  ContabilidadAppSettingsDTO,
  ContabilidadCompanyProfileDTO,
  ContabilidadConfigBootstrap,
  ContabilidadDocumentSeriesDTO,
  ContabilidadTaxParametersDTO,
} from '../config.types'
import type {
  ContabilidadLegalEntityDTO,
  CreateContabilidadLegalEntityBody,
  UpdateContabilidadLegalEntityBody,
} from '../../../../domain/legal-entity.types'
export interface ContabilidadConfigRepository {
  /**
   * Contexto contable (GET bootstrap, sin efectos). Si el backend indica `setupRequired`,
   * ejecuta la configuración inicial explícita (POST setup) y devuelve su resultado.
   */
  bootstrap(params?: {
    legalEntityId?: string
    year?: number
  }): Promise<ContabilidadConfigBootstrap>
  /** Configuración inicial idempotente (catálogos y periodos del año anterior, actual y siguiente). */
  setup(params?: { legalEntityId?: string; year?: number }): Promise<ContabilidadConfigBootstrap>
  listLegalEntities(includeInactive?: boolean): Promise<ContabilidadLegalEntityDTO[]>
  createLegalEntity(body: CreateContabilidadLegalEntityBody): Promise<ContabilidadLegalEntityDTO>
  updateLegalEntity(id: string, body: UpdateContabilidadLegalEntityBody): Promise<ContabilidadLegalEntityDTO>
  updateCompany(
    body: Partial<ContabilidadCompanyProfileDTO>,
  ): Promise<ContabilidadCompanyProfileDTO>
  updateSettings(body: Partial<ContabilidadAppSettingsDTO>): Promise<ContabilidadAppSettingsDTO>
  patchDocumentSeries(
    seriesKey: string,
    body: { sunatSeries?: string; lastNumber?: number; padLength?: number; isActive?: boolean },
  ): Promise<ContabilidadDocumentSeriesDTO>
  /** Parámetros tributarios vigentes (UIT, IGV/IPM, régimen) a una fecha AAAA-MM-DD. */
  taxParameters(date?: string): Promise<ContabilidadTaxParametersDTO>
}
