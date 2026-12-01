import { apiClient } from '@shared/infrastructure/http/api-client'
import { PRODUCCION_CONFIG_APP_SLUG } from '../../domain/config.types'
import type {
  ProduccionAppSettingsDTO,
  ProduccionConfigBootstrap,
  ProduccionFurnitureCategoryDTO,
  ProduccionMaterialCategoryDTO,
  ProduccionProductionStageDTO,
  ProduccionUnitDTO,
  ProduccionNumberingSeriesDTO,
  ProduccionDocumentTypeDTO,
  ProduccionPaymentMethodDTO,
} from '../../domain/config.types'
import type { ProduccionConfigRepository } from '../../domain/repositories/produccion-config.repository'
const scope = { applicationSlug: PRODUCCION_CONFIG_APP_SLUG } as const

function qs(params: Record<string, string | undefined>) {
  const u = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') u.set(k, String(v))
  })
  return u.toString()
}

export const produccionConfigApiRepository: ProduccionConfigRepository = {
  bootstrap: () =>
    apiClient
      .get<ProduccionConfigBootstrap>(`/produccion-config/bootstrap?${qs({ ...scope })}`)
      .then((r) => r.data),

  updateSettings: (body) =>
    apiClient
      .put<ProduccionAppSettingsDTO>(`/produccion-config/settings?${qs({ ...scope })}`, body)
      .then((r) => r.data),

  replaceFurnitureCategories: (categories) =>
    apiClient
      .put<
        ProduccionFurnitureCategoryDTO[]
      >(`/produccion-config/furniture-categories?${qs({ ...scope })}`, { categories })
      .then((r) => r.data),

  replaceMaterialCategories: (categories) =>
    apiClient
      .put<
        ProduccionMaterialCategoryDTO[]
      >(`/produccion-config/material-categories?${qs({ ...scope })}`, { categories })
      .then((r) => r.data),

  replaceProductionStages: (stages) =>
    apiClient
      .put<
        ProduccionProductionStageDTO[]
      >(`/produccion-config/production-stages?${qs({ ...scope })}`, { stages })
      .then((r) => r.data),

  replaceUnits: (units) =>
    apiClient
      .put<ProduccionUnitDTO[]>(`/produccion-config/units?${qs({ ...scope })}`, { units })
      .then((r) => r.data),

  replaceDocumentTypes: (documentTypes) =>
    apiClient
      .put<
        ProduccionDocumentTypeDTO[]
      >(`/produccion-config/document-types?${qs({ ...scope })}`, { documentTypes })
      .then((r) => r.data),

  replacePaymentMethods: (paymentMethods) =>
    apiClient
      .put<
        ProduccionPaymentMethodDTO[]
      >(`/produccion-config/payment-methods?${qs({ ...scope })}`, { paymentMethods })
      .then((r) => r.data),

  patchNumbering: (seriesKey, body) =>
    apiClient
      .patch<ProduccionNumberingSeriesDTO>(
        `/produccion-config/numbering/${seriesKey}?${qs({ ...scope })}`,
        body,
      )
      .then((r) => r.data),
}
