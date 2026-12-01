import type { CurrencyCode } from '@shared/utils/money'
import type { CostBreakdown } from '../../../domain/produccion-costing.types'

export type ProduccionWorkOrderStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type ProduccionWorkOrderPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'
export type ProduccionWorkOrderKind = 'ORDER' | 'STOCK'
export type ProduccionWorkOrderStageStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE'

/** Fila del listado (`GET /produccion-work-orders`). Costos en moneda base. */
export interface ProduccionWorkOrderListItem {
  id: string
  code: string
  legacyCode: string | null
  kind: ProduccionWorkOrderKind
  status: ProduccionWorkOrderStatus
  priority: ProduccionWorkOrderPriority
  clientId: string | null
  clientName: string | null
  orderId: string | null
  orderCode: string | null
  currentStageKey: string | null
  currentStageLabel: string | null
  progressPercent: number
  assignedTo: string | null
  scheduledStart: string | null
  scheduledEnd: string | null
  dueAt: string | null
  completedAt: string | null
  firstLineDescription: string | null
  firstLineQuantity: number | null
  linesCount: number
  furnitureSummary: string
  isOverdue: boolean
  estimated: CostBreakdown
  actual: CostBreakdown
  deviation: CostBreakdown
  estimatedTotal: number
  actualTotal: number
  deviationTotal: number
  updatedAt: string
}

export interface ProduccionWorkOrderStats {
  total: number
  pending: number
  inProgress: number
  completed: number
  active: number
  overdue: number
  completedThisMonth: number
  /** Desviación promedio de las OT terminadas en los últimos 90 días (null sin datos). */
  avgDeviationPercent: number | null
  byStage: { stageKey: string; label: string; count: number }[]
}

export interface ProduccionWorkOrderLine {
  id: string
  orderLineId: string | null
  furnitureId: string
  furnitureCode: string
  furnitureName: string
  description: string
  quantity: number
  producedQty: number
  notes: string | null
}

export interface ProduccionWorkOrderStage {
  id: string
  stageKey: string
  label: string
  sortOrder: number
  status: ProduccionWorkOrderStageStatus
  assignee: string | null
  startedAt: string | null
  completedAt: string | null
  notes: string | null
}

export interface ProduccionWorkOrderMaterialLine {
  id: string
  workOrderLineId: string | null
  materialId: string | null
  materialCode: string | null
  description: string
  unit: string
  plannedQty: number
  /** Costo unitario estimado vigente de la línea (moneda base). */
  estUnitCost: number
  sortOrder: number
  consumedQty: number
  pendingQty: number
  estTotal: number
}

export interface ProduccionWorkOrderConsumption {
  id: string
  materialId: string
  materialCode: string
  materialName: string
  unit: string
  /** Negativa = devolución. */
  quantity: number
  unitCost: number
  totalCost: number
  kind: 'CONSUMPTION' | 'RETURN'
  stockMovementId: string | null
  notes: string | null
  consumedAt: string
}

export interface ProduccionWorkOrderLaborLog {
  id: string
  stageId: string | null
  stageLabel: string | null
  laborRateId: string | null
  workerName: string
  workedAt: string
  hours: number
  hourlyRate: number
  total: number
  notes: string | null
}

export interface ProduccionWorkOrderExpense {
  id: string
  description: string
  amount: number
  currency: CurrencyCode
  exchangeRate: number | null
  amountBase: number
  incurredAt: string
  supplierId: string | null
  supplierName: string | null
  archivoId: string | null
}

export interface ProduccionWorkOrderCostSummary {
  baseCurrency: CurrencyCode
  estimated: CostBreakdown
  actual: CostBreakdown
  deviation: CostBreakdown
  deviationPercent: number | null
  counts: { consumptions: number; laborLogs: number; expenses: number }
}

/** Detalle (`GET :id` y respuesta de todas las escrituras de sub-recursos). */
export interface ProduccionWorkOrderDetail {
  id: string
  applicationId: string
  code: string
  legacyCode: string | null
  kind: ProduccionWorkOrderKind
  status: ProduccionWorkOrderStatus
  priority: ProduccionWorkOrderPriority
  clientId: string | null
  clientName: string | null
  orderId: string | null
  orderCode: string | null
  orderStatus: string | null
  assignedTo: string | null
  scheduledStart: string | null
  scheduledEnd: string | null
  dueAt: string | null
  startedAt: string | null
  completedAt: string | null
  closedAt: string | null
  notes: string | null
  currentStageKey: string | null
  currentStageLabel: string | null
  progressPercent: number
  isOverdue: boolean
  hasConsumptions: boolean
  baseCurrency: CurrencyCode
  estimated: CostBreakdown
  createdAt: string
  updatedAt: string
  lines: ProduccionWorkOrderLine[]
  stages: ProduccionWorkOrderStage[]
  materialLines: ProduccionWorkOrderMaterialLine[]
  consumptions: ProduccionWorkOrderConsumption[]
  laborLogs: ProduccionWorkOrderLaborLog[]
  expenses: ProduccionWorkOrderExpense[]
  costSummary: ProduccionWorkOrderCostSummary
}

export interface ListWorkOrdersParams {
  page?: number
  limit?: number
  search?: string
  status?: ProduccionWorkOrderStatus[]
  stageKey?: string
  kind?: ProduccionWorkOrderKind
  priority?: ProduccionWorkOrderPriority
  assignedTo?: string
  clientId?: string
  overdue?: boolean
}

/** OT de stock (`POST /produccion-work-orders`). */
export interface CreateStockWorkOrderPayload {
  furnitureId: string
  quantity: number
  scheduledStart?: string | null
  scheduledEnd?: string | null
  dueAt?: string | null
  priority?: ProduccionWorkOrderPriority
  assignedTo?: string | null
  notes?: string | null
}

/** Cabecera editable (`PATCH :id`). */
export interface UpdateWorkOrderHeaderPayload {
  priority?: ProduccionWorkOrderPriority
  assignedTo?: string | null
  scheduledStart?: string | null
  scheduledEnd?: string | null
  dueAt?: string | null
  notes?: string | null
}

export interface UpdateWorkOrderStagePayload {
  status?: ProduccionWorkOrderStageStatus
  assignee?: string | null
  notes?: string | null
  markDone?: boolean
}

export interface CloseWorkOrderResult {
  workOrder: ProduccionWorkOrderDetail
  costSummary: ProduccionWorkOrderCostSummary
  finishedStock: {
    furnitureId: string
    producedQty: number
    qtyAfter: number
    avgCostAfter: number
    unitActualCost: number
  } | null
}

export interface CancelWorkOrderResult {
  workOrder: ProduccionWorkOrderDetail
  hasConsumptions: boolean
  orderId: string | null
}

export interface ProposeConsumptionLine {
  materialLineId: string
  materialId: string | null
  description: string
  unit: string
  plannedQty: number
  consumedQty: number
  proposedQty: number
  /** Stock − comprometido por otras OT (null si la línea no tiene material). */
  available: number | null
  notConsumable: boolean
}

export interface ProposeConsumptionResult {
  workOrderId: string
  status: ProduccionWorkOrderStatus
  canConsume: boolean
  lines: ProposeConsumptionLine[]
}

export interface ConsumeMaterialsPayload {
  items: { materialLineId?: string; materialId?: string; quantity: number; notes?: string | null }[]
  notes?: string | null
}

export interface ConsumeMaterialsResult {
  workOrder: ProduccionWorkOrderDetail
  consumptions: ProduccionWorkOrderConsumption[]
  warnings: string[]
}

export interface ReturnMaterialsPayload {
  items: { materialId: string; quantity: number; notes?: string | null }[]
  notes?: string | null
}

export interface ReturnMaterialsResult {
  workOrder: ProduccionWorkOrderDetail
  returns: ProduccionWorkOrderConsumption[]
}

export interface WorkOrderMaterialLinePayload {
  materialId?: string | null
  description?: string | null
  unit?: string | null
  plannedQty?: number
  estUnitCost?: number | null
}

export interface WorkOrderLaborLogPayload {
  stageId?: string | null
  laborRateId?: string | null
  workerName: string
  workedAt: string
  hours: number
  hourlyRate?: number | null
  notes?: string | null
}

export interface WorkOrderExpensePayload {
  description: string
  amount: number
  currency: CurrencyCode
  exchangeRate?: number | null
  incurredAt: string
  supplierId?: string | null
  archivoId?: string | null
}
