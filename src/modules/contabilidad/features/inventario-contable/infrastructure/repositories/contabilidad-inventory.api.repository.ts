import { apiClient } from '@shared/infrastructure/http/api-client'
import { getContabilidadApiScope } from '../../../../config/api-scope'
import type { ContabilidadInventoryRepository } from '../../domain/repositories/contabilidad-inventory.repository'

/** applicationSlug + empresa activa (RUC) + filtros no vacíos */
function qs(extra?: Record<string, string | undefined>) {
  const u = new URLSearchParams()
  Object.entries({ ...getContabilidadApiScope(), ...extra }).forEach(([k, v]) => {
    if (v !== undefined && v !== '') u.set(k, String(v))
  })
  return u.toString()
}

const BASE = '/contabilidad-inventory'

export const contabilidadInventoryApiRepository: ContabilidadInventoryRepository = {
  getCatalog: () => apiClient.get(`${BASE}/catalog?${qs()}`).then((r) => r.data),

  listItems: (params) => apiClient.get(`${BASE}/items?${qs(params)}`).then((r) => r.data),

  createItem: (body) => apiClient.post(`${BASE}/items?${qs()}`, body).then((r) => r.data),

  updateItem: (id, body) => apiClient.patch(`${BASE}/items/${id}?${qs()}`, body).then((r) => r.data),

  listMovements: (params) => apiClient.get(`${BASE}/movements?${qs(params)}`).then((r) => r.data),

  createMovement: (body) => apiClient.post(`${BASE}/movements?${qs()}`, body).then((r) => r.data),

  annulMovement: (id, reason) =>
    apiClient.post(`${BASE}/movements/${id}/annul?${qs()}`, { reason }).then((r) => r.data),

  getKardex: (itemId, window) =>
    apiClient
      .get(`${BASE}/items/${itemId}/kardex?${qs({ ...window, legalEntityId: undefined })}`)
      .then((r) => r.data),

  getValuedBalance: (params) =>
    apiClient.get(`${BASE}/valued-balance?${qs({ ...params })}`).then((r) => r.data),

  exportValuedBalance: (params) =>
    apiClient.get<Blob>(`${BASE}/valued-balance/export/excel?${qs({ ...params })}`, {
      responseType: 'blob',
    }),

  getFormat131: (periodId, itemId) =>
    apiClient.get(`${BASE}/format-13-1?${qs({ periodId, itemId })}`).then((r) => r.data),

  exportFormat131: (periodId, itemId) =>
    apiClient.get<Blob>(`${BASE}/format-13-1/export/excel?${qs({ periodId, itemId })}`, {
      responseType: 'blob',
    }),
}
