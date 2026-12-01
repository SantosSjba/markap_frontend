import type { CurrencyCode } from '@shared/utils/money'

export type ProduccionPurchaseOrderStatus = 'DRAFT' | 'SENT' | 'PARTIAL' | 'RECEIVED' | 'CANCELLED'

export interface ProduccionSupplierListItem {
  id: string
  companyName: string
  ruc: string
  contactName: string | null
  phone: string | null
  email: string | null
  isActive: boolean
  defaultCurrency: CurrencyCode
  paymentTermsDays: number | null
  linkedMaterialsCount: number
  updatedAt: string
}

export interface ProduccionSupplierMaterialLink {
  id: string
  materialId: string
  materialCode: string
  materialName: string
  category: string
  supplierSku: string | null
  notes: string | null
}

export interface ProduccionSupplierDetail {
  id: string
  companyName: string
  ruc: string
  contactName: string | null
  phone: string | null
  email: string | null
  isActive: boolean
  defaultCurrency: CurrencyCode
  paymentTermsDays: number | null
  legacyCode?: string | null
  notes: string | null
  materialLinks: ProduccionSupplierMaterialLink[]
  updatedAt: string
}

export interface ProduccionPurchaseOrderLine {
  id: string
  materialId: string
  materialCode: string
  materialName: string
  unit: string
  quantityOrdered: number
  quantityReceived: number
  quantityPending: number
  unitPrice: number
  lineTotal: number
}

export interface ProduccionPurchaseOrderListItem {
  id: string
  code: string
  status: ProduccionPurchaseOrderStatus
  supplierId: string
  supplierName: string
  orderedAt: string
  expectedAt: string | null
  linesCount: number
  /** Total de la orden en la moneda de la OC (con IGV si aplica). */
  totalAmount: number
  currency: CurrencyCode
  exchangeRate: number | null
  igvEnabled: boolean
  workOrderId: string | null
  subtotal: number
  igv: number
  total: number
  legacyCode?: string | null
  updatedAt: string
}

export interface ProduccionPurchaseOrderDetail {
  id: string
  code: string
  status: ProduccionPurchaseOrderStatus
  supplierId: string
  supplierName: string
  supplierRuc: string
  orderedAt: string
  expectedAt: string | null
  notes: string | null
  lines: ProduccionPurchaseOrderLine[]
  totalAmount: number
  currency: CurrencyCode
  exchangeRate: number | null
  igvEnabled: boolean
  igvPercent: number
  workOrderId: string | null
  subtotal: number
  igv: number
  total: number
  legacyCode?: string | null
  /** Avisos de la recepción (p. ej. cantidades por encima de lo pedido), si el backend los envía. */
  warnings?: string[]
  updatedAt: string
}

export interface ListSuppliersParams {
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
}

export interface ListPurchaseOrdersParams {
  page?: number
  limit?: number
  search?: string
  status?: ProduccionPurchaseOrderStatus
  supplierId?: string
  currency?: CurrencyCode
}

export interface CreateSupplierPayload {
  companyName: string
  ruc: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
  isActive?: boolean
  defaultCurrency?: CurrencyCode
  paymentTermsDays?: number | null
  notes?: string | null
}

export interface PurchaseOrderLinePayload {
  materialId: string
  quantityOrdered: number
  unitPrice: number
}

export interface CreatePurchaseOrderPayload {
  supplierId: string
  orderedAt?: string
  expectedAt?: string | null
  notes?: string | null
  currency?: CurrencyCode
  exchangeRate?: number | null
  igvEnabled?: boolean
  workOrderId?: string | null
  lines: PurchaseOrderLinePayload[]
}

export interface ReceivePurchaseOrderPayload {
  lines: { lineId: string; quantity: number }[]
  notes?: string | null
}

/** `GET /produccion-purchase-orders/stats` (mes actual de Lima). */
export interface ProduccionPurchaseOrderStats {
  month: string
  total: number
  byStatus: Record<'DRAFT' | 'SENT' | 'PARTIAL' | 'RECEIVED' | 'CANCELLED', number>
  open: number
  /** OC distintas con alguna recepción en el mes. */
  receivedInMonth: number
  pendingToReceiveByCurrency: { currency: CurrencyCode; amount: number }[]
}
