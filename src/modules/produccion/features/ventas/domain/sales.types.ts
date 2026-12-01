import type { CurrencyCode } from '@shared/utils/money'

/** `EXPIRED` es virtual: una SENT con vigencia vencida (lo calcula el backend). */
export type ProduccionQuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED'
export type ProduccionQuotationLineKind = 'CATALOG' | 'CUSTOM'
export type ProduccionOrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'IN_PRODUCTION'
  | 'READY'
  | 'DELIVERED'
  | 'CANCELLED'
export type ProduccionDeliveryStatus = 'SCHEDULED' | 'DELIVERED' | 'CANCELLED'

/** Línea de cotización. `est*` en moneda base; `suggestedUnitPrice` en moneda de la cotización (null sin TC). */
export interface ProduccionQuotationLine {
  id: string
  kind: ProduccionQuotationLineKind
  furnitureId: string
  furnitureCode: string
  furnitureName: string
  furnitureIsCustom: boolean
  description: string
  dimensionsText: string | null
  quantity: number
  unitPrice: number
  discountPercent: number | null
  utilityPercent: number | null
  notes: string | null
  sortOrder: number
  estimatedUnitCost: number | null
  estMaterialsUnitCost: number | null
  estLaborUnitCost: number | null
  estExtrasUnitCost: number | null
  isEstimateFrozen: boolean
  estimateBackfilled: boolean
  suggestedUnitPrice: number | null
  lineSubtotal: number
  lineTotal: number
}

export interface ProduccionQuotationListItem {
  id: string
  code: string
  legacyCode: string | null
  status: ProduccionQuotationStatus
  isExpired: boolean
  clientId: string
  clientName: string
  currency: CurrencyCode
  validUntil: string | null
  sentAt: string | null
  version: number
  parentQuotationId: string | null
  orderId: string | null
  linesCount: number
  total: number
  totalAmount: number
  updatedAt: string
  /** Si el backend lo expone: distingue un rechazo real de una versión «Reemplazada por …». */
  rejectionReason?: string | null
}

export interface ProduccionQuotationTotals {
  grossSubtotal: number
  subtotal: number
  igv: number
  total: number
  suggestedDeposit: number
}

export interface ProduccionQuotationDetail {
  id: string
  code: string
  legacyCode: string | null
  status: ProduccionQuotationStatus
  isExpired: boolean
  clientId: string
  clientName: string
  validUntil: string | null
  sentAt: string | null
  acceptedAt: string | null
  rejectedAt: string | null
  rejectionReason: string | null
  notes: string | null
  currency: CurrencyCode
  baseCurrency: CurrencyCode
  exchangeRate: number | null
  discountAmount: number
  igvEnabled: boolean
  igvPercent: number
  depositPercent: number
  leadTimeDays: number
  deliveryTerms: string | null
  version: number
  parentQuotationId: string | null
  parentQuotationCode: string | null
  orderId: string | null
  orderCode: string | null
  createdAt: string
  updatedAt: string
  lines: ProduccionQuotationLine[]
  totals: ProduccionQuotationTotals
  totalAmount: number
  /** Margen estimado en moneda base; null si falta TC o algún mueble no se puede costear. */
  estimatedMargin: number | null
}

export type ProduccionOrderLineKind = ProduccionQuotationLineKind
export type ProduccionPaymentKind = 'DEPOSIT' | 'PARTIAL' | 'BALANCE' | 'REFUND'
export type ProduccionPaymentStatus = 'PAID' | 'VOID'
export type ProduccionDeliveryType = 'DELIVERY' | 'PICKUP' | 'INSTALLATION'

/** Línea de pedido. `est*` y `actualUnitCost` en moneda base; precios en moneda del pedido. */
export interface ProduccionOrderLine {
  id: string
  kind: ProduccionOrderLineKind
  furnitureId: string
  furnitureCode: string
  furnitureName: string
  furnitureIsCustom: boolean
  description: string
  dimensionsText: string | null
  quantity: number
  unitPrice: number
  discountPercent: number | null
  utilityPercent: number | null
  notes: string | null
  sortOrder: number
  estMaterialsUnitCost: number | null
  estLaborUnitCost: number | null
  estExtrasUnitCost: number | null
  estimatedUnitCost: number | null
  estimateBackfilled: boolean
  fromStock: boolean
  actualUnitCost: number | null
  /** Entregas DELIVERED. */
  deliveredQty: number
  /** Entregas SCHEDULED. */
  scheduledQty: number
  /** cantidad − entregado − programado (≥ 0): lo disponible para una nueva entrega. */
  pendingQty: number
  lineSubtotal: number
  lineTotal: number
}

export interface ProduccionOrderBalance {
  paid: number
  pending: number
  paidPercent: number
}

export interface ProduccionOrderListItem {
  id: string
  code: string
  legacyCode: string | null
  status: ProduccionOrderStatus
  isOverdue: boolean
  clientId: string
  clientName: string
  quotationId: string | null
  quotationCode: string | null
  workOrderId: string | null
  workOrderCode: string | null
  workOrderStatus: string | null
  currency: CurrencyCode
  promisedDeliveryAt: string | null
  orderedAt: string
  linesCount: number
  total: number
  totalAmount: number
  paid: number
  pending: number
  paidPercent: number
  updatedAt: string
}

export interface ProduccionOrderDetail {
  id: string
  code: string
  legacyCode: string | null
  status: ProduccionOrderStatus
  isOverdue: boolean
  clientId: string
  clientName: string
  quotationId: string | null
  quotationCode: string | null
  quotation: { id: string; code: string } | null
  workOrderId: string | null
  workOrderCode: string | null
  workOrder: { id: string; code: string; status: string; progressPercent: number } | null
  currency: CurrencyCode
  baseCurrency: CurrencyCode
  exchangeRate: number | null
  discountAmount: number
  igvEnabled: boolean
  igvPercent: number
  depositPercent: number
  promisedDeliveryAt: string | null
  orderedAt: string
  notes: string | null
  createdAt: string
  updatedAt: string
  lines: ProduccionOrderLine[]
  totals: ProduccionQuotationTotals
  totalAmount: number
  balance: ProduccionOrderBalance
  suggestedDeposit: number
  /** Cobro neto > 0. */
  hasDeposit: boolean
  fullyDelivered: boolean
}

export interface ProduccionPayment {
  id: string
  orderId: string
  kind: ProduccionPaymentKind
  amount: number
  currency: CurrencyCode
  paidAt: string
  methodCode: string | null
  reference: string | null
  archivoId: string | null
  notes: string | null
  status: ProduccionPaymentStatus
  createdAt: string
  updatedAt: string
}

export interface ProduccionOrderPayments {
  data: ProduccionPayment[]
  currency: CurrencyCode
  total: number
  suggestedDeposit: number
  balance: ProduccionOrderBalance
}

export interface ProduccionPaymentResult {
  payment: ProduccionPayment
  balance: ProduccionOrderBalance
}

export interface ProduccionMaterialRequirement {
  materialId: string
  code: string
  name: string
  unit: string
  required: number
  inStock: number
  committed: number
  shortage: number
  defaultSupplier: { id: string; name: string } | null
}

export interface ProduccionMaterialRequirements {
  orderId: string
  source: 'BOM' | 'WORK_ORDER'
  workOrderId: string | null
  baseCurrency: CurrencyCode
  materials: ProduccionMaterialRequirement[]
  unlinked: { description: string; unit: string; required: number }[]
}

export interface ProduccionPurchaseSuggestionResult {
  created: {
    purchaseOrderId: string
    code: string
    supplierId: string
    supplierName: string
    lines: { materialId: string; materialName: string; quantityOrdered: number; unitPrice: number }[]
  }[]
  withoutSupplier: { materialId: string; name: string; shortage: number }[]
}

export interface ProduccionCancelOrderResult {
  order: ProduccionOrderDetail
  workOrderStillOpen: boolean
  cancelledDeliveries?: number
}

export interface ProduccionDeliveryLine {
  id: string
  orderLineId: string
  furnitureId: string
  furnitureCode: string
  furnitureName: string
  description: string
  fromStock: boolean
  quantity: number
}

export interface ProduccionDeliveryListItem {
  id: string
  code: string
  legacyCode: string | null
  status: ProduccionDeliveryStatus
  isOverdue: boolean
  orderId: string
  orderCode: string
  clientId: string
  clientName: string
  deliveryType: ProduccionDeliveryType
  scheduledAt: string | null
  deliveredAt: string | null
  address: string | null
  recipientName: string | null
  linesCount: number
  linesSummary: string
  updatedAt: string
}

export interface ProduccionDeliveryDetail {
  id: string
  code: string
  legacyCode: string | null
  status: ProduccionDeliveryStatus
  isOverdue: boolean
  orderId: string
  orderCode: string
  orderStatus: ProduccionOrderStatus
  clientId: string
  clientName: string
  deliveryType: ProduccionDeliveryType
  scheduledAt: string | null
  deliveredAt: string | null
  address: string | null
  contactPhone: string | null
  recipientName: string | null
  deliveryCost: number | null
  currency: CurrencyCode
  signedGuideArchivoId: string | null
  balanceOverrideReason: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  lines: ProduccionDeliveryLine[]
  linesSummary: string
}

export interface ListQuotationsParams {
  page?: number
  limit?: number
  search?: string
  status?: ProduccionQuotationStatus
  clientId?: string
  currency?: CurrencyCode
  furnitureId?: string
}

export interface ListOrdersParams {
  page?: number
  limit?: number
  search?: string
  status?: ProduccionOrderStatus
  clientId?: string
  currency?: CurrencyCode
  furnitureId?: string
  overdue?: boolean
}

export interface ListDeliveriesParams {
  page?: number
  limit?: number
  search?: string
  status?: ProduccionDeliveryStatus
  orderId?: string
  /** YYYY-MM-DD sobre `scheduledAt`. */
  from?: string
  to?: string
  overdue?: boolean
}

/** Cabecera de la cotización (`POST`/`PATCH /produccion-quotations`). Las líneas van por `/lines`. */
export interface QuotationHeaderPayload {
  clientId: string
  currency?: CurrencyCode | null
  exchangeRate?: number | null
  validUntil?: string
  discountAmount?: number | null
  igvEnabled?: boolean | null
  depositPercent?: number | null
  leadTimeDays?: number | null
  deliveryTerms?: string | null
  notes?: string | null
}

export type UpdateQuotationHeaderPayload = Partial<QuotationHeaderPayload>

/** Datos de la ficha privada que se crea con una línea a medida. */
export interface QuotationCustomFurniturePayload {
  name: string
  category: string
  dimensionsText?: string | null
  finish?: string | null
  material?: string | null
  widthCm?: number | null
  depthCm?: number | null
  heightCm?: number | null
  description?: string | null
}

export interface AddQuotationLinePayload {
  kind: ProduccionQuotationLineKind
  furnitureId?: string | null
  custom?: QuotationCustomFurniturePayload | null
  quantity: number
  unitPrice: number
  discountPercent?: number | null
  utilityPercent?: number | null
  description?: string | null
  dimensionsText?: string | null
  notes?: string | null
}

export interface UpdateQuotationLinePayload {
  furnitureId?: string | null
  quantity?: number
  unitPrice?: number
  discountPercent?: number | null
  utilityPercent?: number | null
  description?: string | null
  dimensionsText?: string | null
  notes?: string | null
}

export interface AcceptQuotationResult {
  quotation: ProduccionQuotationDetail
  order?: ProduccionOrderDetail
}

/** Cabecera del pedido directo (`POST`/`PATCH /produccion-orders`). Las líneas van por `/lines`. */
export interface OrderHeaderPayload {
  clientId: string
  currency?: CurrencyCode | null
  exchangeRate?: number | null
  discountAmount?: number | null
  igvEnabled?: boolean | null
  depositPercent?: number | null
  /** YYYY-MM-DD */
  promisedDeliveryAt?: string | null
  orderedAt?: string | null
  notes?: string | null
}

export type UpdateOrderHeaderPayload = Partial<OrderHeaderPayload>

export interface AddOrderLinePayload extends AddQuotationLinePayload {
  /** Solo CATALOG: se entrega desde stock terminado (no va a OT). */
  fromStock?: boolean | null
}

export interface UpdateOrderLinePayload extends UpdateQuotationLinePayload {
  fromStock?: boolean | null
}

export type OrderRefundDecision = 'REFUND_RECORDED' | 'KEEP_CREDIT'

export interface CancelOrderPayload {
  refundDecision?: OrderRefundDecision
  note?: string | null
}

export interface CreatePaymentPayload {
  kind: ProduccionPaymentKind
  amount: number
  currency: CurrencyCode
  paidAt?: string | null
  methodCode?: string | null
  reference?: string | null
  notes?: string | null
}

export interface DeliveryLinePayload {
  orderLineId: string
  quantity: number
}

export interface CreateDeliveryPayload {
  orderId: string
  deliveryType?: ProduccionDeliveryType
  scheduledAt?: string | null
  address?: string | null
  contactPhone?: string | null
  recipientName?: string | null
  deliveryCost?: number | null
  notes?: string | null
  lines: DeliveryLinePayload[]
}

export type UpdateDeliveryPayload = Partial<Omit<CreateDeliveryPayload, 'orderId'>>

export interface MarkDeliveredPayload {
  deliveredAt?: string | null
  signedGuideArchivoId?: string | null
  balanceOverrideReason?: string | null
}

/** Monto en una moneda (las listas vienen ordenadas PEN, USD, EUR y nunca se suman entre sí). */
export interface ProduccionCurrencyAmount {
  currency: CurrencyCode
  amount: number
}

/** `GET /produccion-quotations/stats` (periodo por defecto: el mes actual de Lima). */
export interface ProduccionQuotationStats {
  period: { from: string; to: string }
  draft: number
  sent: number
  expired: number
  open: number
  acceptedInRange: number
  rejectedInRange: number
  acceptanceRate: number | null
  /** Neto, sin IGV. */
  acceptedByCurrency: ProduccionCurrencyAmount[]
  /** Total con IGV de las cotizaciones DRAFT + SENT vigentes. */
  portfolioByCurrency: ProduccionCurrencyAmount[]
}

/** `GET /produccion-quotations/:id/versions` — la raíz y todas sus versiones, por número. */
export interface ProduccionQuotationVersion {
  id: string
  code: string
  version: number
  parentQuotationId: string | null
  status: ProduccionQuotationStatus
  total: number
  currency: CurrencyCode
  createdAt: string
  isCurrent: boolean
}

/** `GET /produccion-orders/stats` */
export interface ProduccionOrderStats {
  active: number
  pending: number
  confirmed: number
  inProduction: number
  ready: number
  overdue: number
  ordersWithBalance: number
  receivableByCurrency: ProduccionCurrencyAmount[]
}
