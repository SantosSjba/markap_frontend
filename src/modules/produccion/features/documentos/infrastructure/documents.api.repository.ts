import { apiClient } from '@shared/infrastructure/http/api-client'
import { PRODUCCION_APP_SLUG } from '../../../config/app.constants'
import type { ProduccionDocumentsRepository } from '../domain/repositories/documents.repository'
import type {
  ListProduccionDocumentsResponse,
  ProduccionDocumentRow,
} from '../domain/document.types'
const BASE = '/produccion-documents'
const slugParams = () => ({ applicationSlug: PRODUCCION_APP_SLUG })
const LINK_KEYS = ['orderId', 'workOrderId', 'quotationId', 'furnitureId', 'supplierId', 'clientId'] as const

export const produccionDocumentsApi: ProduccionDocumentsRepository = {
  list: (params) => {
    const sp = new URLSearchParams()
    sp.set('applicationSlug', PRODUCCION_APP_SLUG)
    sp.set('page', String(params.page))
    sp.set('limit', String(params.limit))
    if (params.docType) sp.set('docType', params.docType)
    if (params.search) sp.set('search', params.search)
    for (const k of LINK_KEYS) if (params[k]) sp.set(k, params[k]!)
    return apiClient.get<ListProduccionDocumentsResponse>(`${BASE}?${sp}`).then((r) => r.data)
  },

  upload: (payload) => {
    const fd = new FormData()
    fd.append('file', payload.file)
    fd.append('docType', payload.docType)
    fd.append('title', payload.title)
    if (payload.notes) fd.append('notes', payload.notes)
    for (const k of LINK_KEYS) if (k !== 'clientId' && payload[k]) fd.append(k, payload[k]!)
    return apiClient
      .post<ProduccionDocumentRow>(BASE, fd, {
        params: slugParams(),
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },

  update: (id, payload) =>
    apiClient
      .patch<ProduccionDocumentRow>(`${BASE}/${id}`, payload, { params: slugParams() })
      .then((r) => r.data),

  delete: (id) =>
    apiClient.delete(`${BASE}/${id}`, { params: slugParams() }).then(() => undefined),
}
