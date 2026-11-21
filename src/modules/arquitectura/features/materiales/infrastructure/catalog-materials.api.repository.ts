import { apiClient } from '@shared/infrastructure/http/api-client'
import { ARQUITECTURA_APP_SLUG } from '../../../config/app.constants'
import type { ArquitecturaCatalogMaterialsRepository } from '../domain/repositories/catalogMaterials.repository'
import type {
  ArquitecturaCatalogMaterialStats,
  CreateArquitecturaCatalogMaterialPayload,
  ArquitecturaCatalogMaterialDetail,
  ListArquitecturaCatalogMaterialsParams,
  ListArquitecturaCatalogMaterialsResponse,
  UpdateArquitecturaCatalogMaterialPayload,
} from '../domain/catalog.types'
const BASE = '/arquitectura-catalog-materials'

function slug(params?: ListArquitecturaCatalogMaterialsParams) {
  return params?.applicationSlug ?? ARQUITECTURA_APP_SLUG
}

export const arquitecturaCatalogMaterialsApiRepository: ArquitecturaCatalogMaterialsRepository = {
  getList: (params: ListArquitecturaCatalogMaterialsParams = {}) => {
    const searchParams = new URLSearchParams()
    searchParams.set('applicationSlug', slug(params))
    searchParams.set('page', String(params.page ?? 1))
    searchParams.set('limit', String(params.limit ?? 20))
    if (params.search) searchParams.set('search', params.search)
    if (params.stock) searchParams.set('stock', params.stock)
    if (params.category) searchParams.set('category', params.category)
    return apiClient
      .get<ListArquitecturaCatalogMaterialsResponse>(`${BASE}?${searchParams.toString()}`)
      .then((r) => r.data)
  },

  getById: (id: string) =>
    apiClient
      .get<ArquitecturaCatalogMaterialDetail>(`${BASE}/${id}`, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  create: (payload: CreateArquitecturaCatalogMaterialPayload) =>
    apiClient
      .post<ArquitecturaCatalogMaterialDetail>(BASE, payload, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  update: (id: string, payload: UpdateArquitecturaCatalogMaterialPayload) =>
    apiClient
      .patch<ArquitecturaCatalogMaterialDetail>(`${BASE}/${id}`, payload, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  delete: (id: string) =>
    apiClient
      .delete(`${BASE}/${id}`, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then(() => undefined),

  uploadAsset: (file: File, kind: 'technical-sheet' | 'image', materialId?: string) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('kind', kind)
    if (materialId) fd.append('materialId', materialId)
    return apiClient
      .post<{
        objectKey: string
        url: string
        archivoId: string
        downloadUrl: string | null
        kind: string
      }>(`${BASE}/upload`, fd, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },

  getStats: () =>
    apiClient
      .get<ArquitecturaCatalogMaterialStats>(`${BASE}/stats`, { params: { applicationSlug: ARQUITECTURA_APP_SLUG } })
      .then((r) => r.data),
}
