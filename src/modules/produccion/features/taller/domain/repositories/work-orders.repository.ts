import type {
  CancelWorkOrderResult,
  CloseWorkOrderResult,
  ConsumeMaterialsPayload,
  ConsumeMaterialsResult,
  CreateStockWorkOrderPayload,
  ListWorkOrdersParams,
  ProduccionWorkOrderCostSummary,
  ProduccionWorkOrderDetail,
  ProduccionWorkOrderListItem,
  ProduccionWorkOrderStats,
  ProposeConsumptionResult,
  ReturnMaterialsPayload,
  ReturnMaterialsResult,
  UpdateWorkOrderHeaderPayload,
  UpdateWorkOrderStagePayload,
  WorkOrderExpensePayload,
  WorkOrderLaborLogPayload,
  WorkOrderMaterialLinePayload,
} from '../work-orders.types'

export interface ProduccionWorkOrdersRepository {
  list: (params?: ListWorkOrdersParams) => Promise<{ data: ProduccionWorkOrderListItem[]; total: number }>
  getStats: () => Promise<ProduccionWorkOrderStats>
  getById: (id: string) => Promise<ProduccionWorkOrderDetail>
  getCostSummary: (id: string) => Promise<ProduccionWorkOrderCostSummary>
  createStock: (payload: CreateStockWorkOrderPayload) => Promise<ProduccionWorkOrderDetail>
  updateHeader: (id: string, payload: UpdateWorkOrderHeaderPayload) => Promise<ProduccionWorkOrderDetail>
  start: (id: string) => Promise<ProduccionWorkOrderDetail>
  updateStage: (id: string, stageId: string, payload: UpdateWorkOrderStagePayload) => Promise<ProduccionWorkOrderDetail>
  close: (id: string, producedQty?: number) => Promise<CloseWorkOrderResult>
  cancel: (id: string) => Promise<CancelWorkOrderResult>
  delete: (id: string) => Promise<undefined>
  proposeConsumption: (id: string) => Promise<ProposeConsumptionResult>
  consumeMaterials: (id: string, payload: ConsumeMaterialsPayload) => Promise<ConsumeMaterialsResult>
  returnMaterials: (id: string, payload: ReturnMaterialsPayload) => Promise<ReturnMaterialsResult>
  addMaterialLine: (id: string, payload: WorkOrderMaterialLinePayload) => Promise<ProduccionWorkOrderDetail>
  updateMaterialLine: (id: string, lineId: string, payload: WorkOrderMaterialLinePayload) => Promise<ProduccionWorkOrderDetail>
  deleteMaterialLine: (id: string, lineId: string) => Promise<ProduccionWorkOrderDetail>
  addLaborLog: (id: string, payload: WorkOrderLaborLogPayload) => Promise<ProduccionWorkOrderDetail>
  updateLaborLog: (id: string, logId: string, payload: Partial<WorkOrderLaborLogPayload>) => Promise<ProduccionWorkOrderDetail>
  deleteLaborLog: (id: string, logId: string) => Promise<ProduccionWorkOrderDetail>
  addExpense: (id: string, payload: WorkOrderExpensePayload) => Promise<ProduccionWorkOrderDetail>
  updateExpense: (id: string, expenseId: string, payload: Partial<WorkOrderExpensePayload>) => Promise<ProduccionWorkOrderDetail>
  deleteExpense: (id: string, expenseId: string) => Promise<ProduccionWorkOrderDetail>
}
