import { apiClient } from '@shared/infrastructure/http/api-client'
import { getContabilidadApiScope } from '../../../../config/api-scope'
import { CONTABILIDAD_CONFIG_APP_SLUG } from '../../domain/config.types'
import type { ContabilidadLegalEntityDTO } from '../../../../domain/legal-entity.types'
import type {
  ContabilidadAppSettingsDTO,
  ContabilidadCompanyProfileDTO,
  ContabilidadConfigBootstrap,
  ContabilidadConfigBootstrapRaw,
  ContabilidadDocumentSeriesDTO,
  ContabilidadTaxParametersDTO,
} from '../../domain/config.types'
import type { ContabilidadConfigRepository } from '../../domain/repositories/contabilidad-config.repository'
const scope = { applicationSlug: CONTABILIDAD_CONFIG_APP_SLUG } as const

function qs(params: Record<string, string | undefined>) {
  const u = new URLSearchParams()
  Object.entries({ ...getContabilidadApiScope(), ...scope, ...params }).forEach(([k, v]) => {
    if (v !== undefined && v !== '') u.set(k, String(v))
  })
  return u.toString()
}

function setup(params?: { legalEntityId?: string; year?: number }) {
  return apiClient
    .post<ContabilidadConfigBootstrap>(`/contabilidad-config/setup?${qs({})}`, {
      legalEntityId: params?.legalEntityId ?? null,
      year: params?.year ?? null,
    })
    .then((r) => r.data)
}

export const contabilidadConfigApiRepository: ContabilidadConfigRepository = {
  bootstrap: async (params) => {
    const { data } = await apiClient.get<ContabilidadConfigBootstrapRaw>(
      `/contabilidad-config/bootstrap?${qs({
        legalEntityId: params?.legalEntityId,
        year: params?.year !== undefined ? String(params.year) : undefined,
      })}`,
    )
    if (data.setupRequired || !data.company || !data.settings || !data.defaultLegalEntityId) {
      // Primera vez (o empresa sin periodos): configuración inicial explícita.
      return setup({ legalEntityId: params?.legalEntityId, year: params?.year ?? data.year })
    }
    return data as ContabilidadConfigBootstrap
  },

  setup,

  listLegalEntities: (includeInactive) =>
    apiClient
      .get<{ entities: ContabilidadLegalEntityDTO[] }>(
        `/contabilidad-legal-entities?${qs({ includeInactive: includeInactive ? 'true' : undefined })}`,
      )
      .then((r) => r.data.entities),

  createLegalEntity: (body) =>
    apiClient
      .post<ContabilidadLegalEntityDTO>(`/contabilidad-legal-entities?${qs({})}`, body)
      .then((r) => r.data),

  updateLegalEntity: (id, body) =>
    apiClient
      .patch<ContabilidadLegalEntityDTO>(`/contabilidad-legal-entities/${id}?${qs({})}`, body)
      .then((r) => r.data),

  updateCompany: (body) =>
    apiClient
      .put<ContabilidadCompanyProfileDTO>(`/contabilidad-config/company?${qs({ ...scope })}`, body)
      .then((r) => r.data),

  updateSettings: (body) =>
    apiClient
      .put<ContabilidadAppSettingsDTO>(`/contabilidad-config/settings?${qs({ ...scope })}`, body)
      .then((r) => r.data),

  patchDocumentSeries: (seriesKey, body) =>
    apiClient
      .patch<ContabilidadDocumentSeriesDTO>(
        `/contabilidad-config/document-series/${seriesKey}?${qs({ ...scope })}`,
        body,
      )
      .then((r) => r.data),

  taxParameters: (date) =>
    apiClient
      .get<ContabilidadTaxParametersDTO>(`/contabilidad-taxes/tax-parameters?${qs({ date })}`)
      .then((r) => r.data),
}
