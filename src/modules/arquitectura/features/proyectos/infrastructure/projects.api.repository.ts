import { apiClient } from '@shared/infrastructure/http/api-client'
import { ARQUITECTURA_APP_SLUG } from '../../../config/app.constants'
import type {
  CreateArquitecturaProjectActivityPayload,
  CreateArquitecturaProjectPayload,
  ArquitecturaClientPaymentDto,
  ArquitecturaClientProjectsSummary,
  ArquitecturaProjectDetail,
  ArquitecturaProjectStats,
  ListArquitecturaProjectsParams,
  ListArquitecturaProjectsResponse,
  UpdateArquitecturaProjectPayload,
} from '../domain/project.types'
import type { ArquitecturaProjectsRepository } from '../domain/repositories/projects.repository'
const BASE = '/arquitectura-projects'

export const arquitecturaProjectsApiRepository: ArquitecturaProjectsRepository = {
  getList: (params: ListArquitecturaProjectsParams) => {
    const searchParams = new URLSearchParams()
    searchParams.set('applicationSlug', params.applicationSlug ?? ARQUITECTURA_APP_SLUG)
    searchParams.set('page', String(params.page ?? 1))
    searchParams.set('limit', String(params.limit ?? 10))
    if (params.search) searchParams.set('search', params.search)
    if (params.status) searchParams.set('status', params.status)
    if (params.inProgressOnly) searchParams.set('inProgressOnly', 'true')
    if (params.clientId) searchParams.set('clientId', params.clientId)
    if (params.projectType) searchParams.set('projectType', params.projectType)
    if (params.agentId) searchParams.set('agentId', params.agentId)
    return apiClient
      .get<ListArquitecturaProjectsResponse>(`${BASE}?${searchParams.toString()}`)
      .then((r) => r.data)
  },

  getById: (id: string) =>
    apiClient
      .get<ArquitecturaProjectDetail>(`${BASE}/${id}`, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  create: (payload: CreateArquitecturaProjectPayload) =>
    apiClient
      .post<ArquitecturaProjectDetail>(BASE, {
        ...payload,
        applicationSlug: ARQUITECTURA_APP_SLUG,
      })
      .then((r) => r.data),

  update: (id: string, payload: UpdateArquitecturaProjectPayload) =>
    apiClient
      .patch<ArquitecturaProjectDetail>(`${BASE}/${id}`, payload, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  getStats: () =>
    apiClient
      .get<ArquitecturaProjectStats>(`${BASE}/stats`, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  getClientsSummary: (clientIds) =>
    apiClient
      .get<ArquitecturaClientProjectsSummary[]>(`${BASE}/clients/summary`, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG, clientIds: clientIds.join(',') },
      })
      .then((r) => r.data),

  getClientPayments: (clientId) =>
    apiClient
      .get<ArquitecturaClientPaymentDto[]>(`${BASE}/clients/${clientId}/payments`, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  createActivity: (projectId: string, payload: CreateArquitecturaProjectActivityPayload) =>
    apiClient
      .post(`${BASE}/${encodeURIComponent(projectId)}/activities`, payload, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),

  deleteActivity: (projectId: string, activityId: string) =>
    apiClient
      .delete(`${BASE}/${encodeURIComponent(projectId)}/activities/${encodeURIComponent(activityId)}`, {
        params: { applicationSlug: ARQUITECTURA_APP_SLUG },
      })
      .then((r) => r.data),
}
