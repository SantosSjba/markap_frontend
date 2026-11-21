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
} from '../project.types'
export interface ArquitecturaProjectsRepository {
  getList: (params: ListArquitecturaProjectsParams) => Promise<ListArquitecturaProjectsResponse>
  getById: (id: string) => Promise<ArquitecturaProjectDetail>
  create: (payload: CreateArquitecturaProjectPayload) => Promise<ArquitecturaProjectDetail>
  update: (id: string, payload: UpdateArquitecturaProjectPayload) => Promise<ArquitecturaProjectDetail>
  getStats: () => Promise<ArquitecturaProjectStats>
  getClientsSummary: (clientIds: string[]) => Promise<ArquitecturaClientProjectsSummary[]>
  getClientPayments: (clientId: string) => Promise<ArquitecturaClientPaymentDto[]>
  createActivity: (projectId: string, payload: CreateArquitecturaProjectActivityPayload) => Promise<ArquitecturaProjectDetail>
  deleteActivity: (projectId: string, activityId: string) => Promise<ArquitecturaProjectDetail>
}
