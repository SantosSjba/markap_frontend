import type { ProduccionWorkOrdersRepository } from '../domain/repositories/work-orders.repository'
import { apiClient } from '@shared/infrastructure/http/api-client'
import { PRODUCCION_APP_SLUG } from '../../../config/app.constants'
import type {
  CancelWorkOrderResult,
  CloseWorkOrderResult,
  ConsumeMaterialsResult,
  ListWorkOrdersParams,
  ProduccionWorkOrderCostSummary,
  ProduccionWorkOrderDetail,
  ProduccionWorkOrderListItem,
  ProduccionWorkOrderStats,
  ProposeConsumptionResult,
  ReturnMaterialsResult,
} from '../domain/work-orders.types'

const BASE = '/produccion-work-orders'
const cfg = { params: { applicationSlug: PRODUCCION_APP_SLUG } }

function query(params: ListWorkOrdersParams = {}) {
  const sp = new URLSearchParams()
  sp.set('applicationSlug', PRODUCCION_APP_SLUG)
  sp.set('page', String(params.page ?? 1))
  sp.set('limit', String(params.limit ?? 20))
  if (params.search) sp.set('search', params.search)
  if (params.status?.length) sp.set('status', params.status.join(','))
  if (params.stageKey) sp.set('stageKey', params.stageKey)
  if (params.kind) sp.set('kind', params.kind)
  if (params.priority) sp.set('priority', params.priority)
  if (params.assignedTo) sp.set('assignedTo', params.assignedTo)
  if (params.clientId) sp.set('clientId', params.clientId)
  if (params.overdue) sp.set('overdue', 'true')
  return sp.toString()
}

const get = <T>(url: string) => apiClient.get<T>(url, cfg).then((r) => r.data)
const post = <T>(url: string, body: unknown = {}) => apiClient.post<T>(url, body, cfg).then((r) => r.data)
const patch = <T>(url: string, body: unknown) => apiClient.patch<T>(url, body, cfg).then((r) => r.data)
const del = <T>(url: string) => apiClient.delete<T>(url, cfg).then((r) => r.data)

export const produccionWorkOrdersApi: ProduccionWorkOrdersRepository = {
  list: (params = {}) =>
    apiClient
      .get<{ data: ProduccionWorkOrderListItem[]; total: number }>(`${BASE}?${query(params)}`)
      .then((r) => r.data),
  getStats: () => get<ProduccionWorkOrderStats>(`${BASE}/stats`),
  getById: (id) => get<ProduccionWorkOrderDetail>(`${BASE}/${id}`),
  getCostSummary: (id) => get<ProduccionWorkOrderCostSummary>(`${BASE}/${id}/cost-summary`),
  createStock: (payload) => post<ProduccionWorkOrderDetail>(BASE, payload),
  updateHeader: (id, payload) => patch<ProduccionWorkOrderDetail>(`${BASE}/${id}`, payload),
  start: (id) => post<ProduccionWorkOrderDetail>(`${BASE}/${id}/start`),
  updateStage: (id, stageId, payload) => patch<ProduccionWorkOrderDetail>(`${BASE}/${id}/stages/${stageId}`, payload),
  close: (id, producedQty) =>
    post<CloseWorkOrderResult>(`${BASE}/${id}/close`, producedQty != null ? { producedQty } : {}),
  cancel: (id) => post<CancelWorkOrderResult>(`${BASE}/${id}/cancel`),
  delete: (id) => apiClient.delete(`${BASE}/${id}`, cfg).then(() => undefined),
  proposeConsumption: (id) => get<ProposeConsumptionResult>(`${BASE}/${id}/propose-consumption`),
  consumeMaterials: (id, payload) => post<ConsumeMaterialsResult>(`${BASE}/${id}/consume-materials`, payload),
  returnMaterials: (id, payload) => post<ReturnMaterialsResult>(`${BASE}/${id}/return-materials`, payload),
  addMaterialLine: (id, payload) => post<ProduccionWorkOrderDetail>(`${BASE}/${id}/material-lines`, payload),
  updateMaterialLine: (id, lineId, payload) =>
    patch<ProduccionWorkOrderDetail>(`${BASE}/${id}/material-lines/${lineId}`, payload),
  deleteMaterialLine: (id, lineId) => del<ProduccionWorkOrderDetail>(`${BASE}/${id}/material-lines/${lineId}`),
  addLaborLog: (id, payload) => post<ProduccionWorkOrderDetail>(`${BASE}/${id}/labor-logs`, payload),
  updateLaborLog: (id, logId, payload) => patch<ProduccionWorkOrderDetail>(`${BASE}/${id}/labor-logs/${logId}`, payload),
  deleteLaborLog: (id, logId) => del<ProduccionWorkOrderDetail>(`${BASE}/${id}/labor-logs/${logId}`),
  addExpense: (id, payload) => post<ProduccionWorkOrderDetail>(`${BASE}/${id}/expenses`, payload),
  updateExpense: (id, expenseId, payload) =>
    patch<ProduccionWorkOrderDetail>(`${BASE}/${id}/expenses/${expenseId}`, payload),
  deleteExpense: (id, expenseId) => del<ProduccionWorkOrderDetail>(`${BASE}/${id}/expenses/${expenseId}`),
}
