import { apiClient } from '@shared/infrastructure/http/api-client'
import { CONTABILIDAD_PLE_APP_SLUG } from '../../domain/ple.types'
import type { ContabilidadPleRepository } from '../../domain/repositories/contabilidad-ple.repository'

function qs(extra?: Record<string, string | number | undefined>) {
  const u = new URLSearchParams()
  u.set('applicationSlug', CONTABILIDAD_PLE_APP_SLUG)
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== '') u.set(k, String(v))
    })
  }
  return u.toString()
}

function fileNameFrom(disposition: unknown, fallback: string) {
  const match = typeof disposition === 'string' ? disposition.match(/filename="?([^"]+)"?/) : null
  return match?.[1] ?? fallback
}

/** Separa los `*Labels` de la respuesta de un listado. */
function splitLabels(data: Record<string, unknown>): Record<string, Record<string, string>> {
  const labels: Record<string, Record<string, string>> = {}
  for (const [key, value] of Object.entries(data)) {
    if (key.endsWith('Labels') && value && typeof value === 'object') labels[key] = value as Record<string, string>
  }
  return labels
}

export const contabilidadPleApiRepository: ContabilidadPleRepository = {
  listBooks: () => apiClient.get(`/contabilidad-ple/books?${qs()}`).then((r) => r.data),

  getMandatoryProfile: () =>
    apiClient.get(`/contabilidad-ple/mandatory-profile?${qs()}`).then((r) => r.data),

  listExportLogs: (periodId, limit) =>
    apiClient.get(`/contabilidad-ple/export-logs?${qs({ periodId, limit })}`).then((r) => r.data),

  generateBooks: (periodId, bookCodes) =>
    apiClient
      .post(`/contabilidad-ple/${periodId}/generate?${qs()}`, { bookCodes })
      .then((r) => r.data),

  downloadZip: async (periodId, bookCodes) => {
    const response = await apiClient.post(
      `/contabilidad-ple/${periodId}/download-zip?${qs()}`,
      { bookCodes },
      { responseType: 'blob' },
    )
    return {
      blob: response.data as Blob,
      fileName: fileNameFrom(response.headers['content-disposition'], `PLE_${periodId}.zip`),
    }
  },

  generateBook: (periodId, bookCode) =>
    apiClient.get(`/contabilidad-ple/${periodId}/${bookCode}?${qs()}`).then((r) => r.data),

  getLibroMayor: (periodId, accountId) =>
    apiClient
      .get(`/contabilidad-ple/consulta/libro-mayor?${qs({ periodId, accountId })}`)
      .then((r) => r.data),

  generateSire: (periodId, book, body) =>
    apiClient.post(`/contabilidad-ple/${periodId}/sire/${book}/generate?${qs()}`, body).then((r) => r.data),

  downloadSire: async (periodId, book, body) => {
    const response = await apiClient.post(`/contabilidad-ple/${periodId}/sire/${book}/download?${qs()}`, body, {
      responseType: 'blob',
    })
    return {
      blob: response.data as Blob,
      fileName: fileNameFrom(response.headers['content-disposition'], `SIRE_${book}_${periodId}.txt`),
    }
  },

  compareSire: (periodId, book, file) => {
    const form = new FormData()
    form.append('file', file)
    return apiClient
      .post(`/contabilidad-ple/${periodId}/sire/${book}/compare?${qs()}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },

  listSalesRegister: (periodId) =>
    apiClient.get(`/contabilidad-ple/consulta/registro-ventas?${qs({ periodId })}`).then((r) => r.data),

  listPurchaseRegister: (periodId) =>
    apiClient.get(`/contabilidad-ple/consulta/registro-compras?${qs({ periodId })}`).then((r) => r.data),

  async listTreasuryMovements(periodId, sourceType) {
    const { data } = await apiClient.get(`/contabilidad-treasury/movements?${qs({ periodId, sourceType })}`)
    return { rows: data.movements ?? [], labels: splitLabels(data) }
  },
}
