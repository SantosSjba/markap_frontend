import type { ProduccionSalesRepository } from '../domain/repositories/sales.repository'
import { apiClient } from '@shared/infrastructure/http/api-client'
import { PRODUCCION_APP_SLUG } from '../../../config/app.constants'
import type {
  AcceptQuotationResult,
  AddOrderLinePayload,
  AddQuotationLinePayload,
  CancelOrderPayload,
  CreateDeliveryPayload,
  CreatePaymentPayload,
  MarkDeliveredPayload,
  OrderHeaderPayload,
  ProduccionCancelOrderResult,
  ProduccionMaterialRequirements,
  ProduccionOrderPayments,
  ProduccionPaymentResult,
  ProduccionPurchaseSuggestionResult,
  UpdateDeliveryPayload,
  UpdateOrderHeaderPayload,
  UpdateOrderLinePayload,
  QuotationHeaderPayload,
  UpdateQuotationHeaderPayload,
  UpdateQuotationLinePayload,
  ListDeliveriesParams,
  ListOrdersParams,
  ListQuotationsParams,
  ProduccionDeliveryDetail,
  ProduccionDeliveryListItem,
  ProduccionOrderDetail,
  ProduccionOrderListItem,
  ProduccionQuotationDetail,
  ProduccionQuotationListItem,
  ProduccionQuotationStats,
  ProduccionQuotationVersion,
  ProduccionOrderStats,
} from '../domain/sales.types'
const QUOTATIONS_BASE = '/produccion-quotations'
const ORDERS_BASE = '/produccion-orders'
const DELIVERIES_BASE = '/produccion-deliveries'

function slugParams() {
  return { applicationSlug: PRODUCCION_APP_SLUG }
}

export const produccionSalesApi: ProduccionSalesRepository = {
  listQuotations: (params: ListQuotationsParams = {}) => {
    const sp = new URLSearchParams()
    sp.set('applicationSlug', PRODUCCION_APP_SLUG)
    sp.set('page', String(params.page ?? 1))
    sp.set('limit', String(params.limit ?? 20))
    if (params.search) sp.set('search', params.search)
    if (params.status) sp.set('status', params.status)
    if (params.clientId) sp.set('clientId', params.clientId)
    if (params.currency) sp.set('currency', params.currency)
    if (params.furnitureId) sp.set('furnitureId', params.furnitureId)
    return apiClient
      .get<{ data: ProduccionQuotationListItem[]; total: number }>(`${QUOTATIONS_BASE}?${sp}`)
      .then((r) => r.data)
  },

  getQuotationStats: () =>
    apiClient
      .get<ProduccionQuotationStats>(`${QUOTATIONS_BASE}/stats`, { params: slugParams() })
      .then((r) => r.data),

  getQuotationVersions: (id: string) =>
    apiClient
      .get<ProduccionQuotationVersion[]>(`${QUOTATIONS_BASE}/${id}/versions`, { params: slugParams() })
      .then((r) => r.data),

  getOrderStats: () =>
    apiClient
      .get<ProduccionOrderStats>(`${ORDERS_BASE}/stats`, { params: slugParams() })
      .then((r) => r.data),

  getQuotation: (id: string) =>
    apiClient
      .get<ProduccionQuotationDetail>(`${QUOTATIONS_BASE}/${id}`, { params: slugParams() })
      .then((r) => r.data),

  createQuotation: (payload: QuotationHeaderPayload) =>
    apiClient
      .post<ProduccionQuotationDetail>(QUOTATIONS_BASE, payload, { params: slugParams() })
      .then((r) => r.data),

  updateQuotation: (id: string, payload: UpdateQuotationHeaderPayload) =>
    apiClient
      .patch<ProduccionQuotationDetail>(`${QUOTATIONS_BASE}/${id}`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  addQuotationLine: (id: string, payload: AddQuotationLinePayload) =>
    apiClient
      .post<ProduccionQuotationDetail>(`${QUOTATIONS_BASE}/${id}/lines`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  updateQuotationLine: (id: string, lineId: string, payload: UpdateQuotationLinePayload) =>
    apiClient
      .patch<ProduccionQuotationDetail>(`${QUOTATIONS_BASE}/${id}/lines/${lineId}`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  deleteQuotationLine: (id: string, lineId: string) =>
    apiClient
      .delete<ProduccionQuotationDetail>(`${QUOTATIONS_BASE}/${id}/lines/${lineId}`, {
        params: slugParams(),
      })
      .then((r) => r.data),

  reorderQuotationLines: (id: string, lineIds: string[]) =>
    apiClient
      .post<ProduccionQuotationDetail>(
        `${QUOTATIONS_BASE}/${id}/lines/reorder`,
        { lineIds },
        { params: slugParams() },
      )
      .then((r) => r.data),

  sendQuotation: (id: string) =>
    apiClient
      .post<ProduccionQuotationDetail>(
        `${QUOTATIONS_BASE}/${id}/send`,
        {},
        { params: slugParams() },
      )
      .then((r) => r.data),

  acceptQuotation: (id: string, createOrder: boolean) =>
    apiClient
      .post<AcceptQuotationResult>(
        `${QUOTATIONS_BASE}/${id}/accept`,
        { createOrder },
        { params: slugParams() },
      )
      .then((r) => r.data),

  rejectQuotation: (id: string, reason: string) =>
    apiClient
      .post<ProduccionQuotationDetail>(
        `${QUOTATIONS_BASE}/${id}/reject`,
        { reason },
        { params: slugParams() },
      )
      .then((r) => r.data),

  newQuotationVersion: (id: string) =>
    apiClient
      .post<ProduccionQuotationDetail>(
        `${QUOTATIONS_BASE}/${id}/new-version`,
        {},
        { params: slugParams() },
      )
      .then((r) => r.data),

  convertQuotationToOrder: (id: string) =>
    apiClient
      .post<ProduccionOrderDetail>(
        `${QUOTATIONS_BASE}/${id}/convert-to-order`,
        {},
        { params: slugParams() },
      )
      .then((r) => r.data),

  deleteQuotation: (id: string) =>
    apiClient.delete(`${QUOTATIONS_BASE}/${id}`, { params: slugParams() }).then(() => undefined),

  fetchQuotationPdfHtml: (id: string) =>
    apiClient
      .get(`${QUOTATIONS_BASE}/${id}/pdf`, {
        params: slugParams(),
        responseType: 'text',
      })
      .then((r) => String(r.data)),

  listOrders: (params: ListOrdersParams = {}) => {
    const sp = new URLSearchParams()
    sp.set('applicationSlug', PRODUCCION_APP_SLUG)
    sp.set('page', String(params.page ?? 1))
    sp.set('limit', String(params.limit ?? 20))
    if (params.search) sp.set('search', params.search)
    if (params.status) sp.set('status', params.status)
    if (params.clientId) sp.set('clientId', params.clientId)
    if (params.currency) sp.set('currency', params.currency)
    if (params.furnitureId) sp.set('furnitureId', params.furnitureId)
    if (params.overdue) sp.set('overdue', 'true')
    return apiClient
      .get<{ data: ProduccionOrderListItem[]; total: number }>(`${ORDERS_BASE}?${sp}`)
      .then((r) => r.data)
  },

  getOrder: (id: string) =>
    apiClient
      .get<ProduccionOrderDetail>(`${ORDERS_BASE}/${id}`, { params: slugParams() })
      .then((r) => r.data),

  createOrder: (payload: OrderHeaderPayload) =>
    apiClient
      .post<ProduccionOrderDetail>(ORDERS_BASE, payload, { params: slugParams() })
      .then((r) => r.data),

  updateOrder: (id: string, payload: UpdateOrderHeaderPayload) =>
    apiClient
      .patch<ProduccionOrderDetail>(`${ORDERS_BASE}/${id}`, payload, { params: slugParams() })
      .then((r) => r.data),

  addOrderLine: (id: string, payload: AddOrderLinePayload) =>
    apiClient
      .post<ProduccionOrderDetail>(`${ORDERS_BASE}/${id}/lines`, payload, { params: slugParams() })
      .then((r) => r.data),

  updateOrderLine: (id: string, lineId: string, payload: UpdateOrderLinePayload) =>
    apiClient
      .patch<ProduccionOrderDetail>(`${ORDERS_BASE}/${id}/lines/${lineId}`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  deleteOrderLine: (id: string, lineId: string) =>
    apiClient
      .delete<ProduccionOrderDetail>(`${ORDERS_BASE}/${id}/lines/${lineId}`, {
        params: slugParams(),
      })
      .then((r) => r.data),

  confirmOrder: (id: string) =>
    apiClient
      .post<ProduccionOrderDetail>(`${ORDERS_BASE}/${id}/confirm`, {}, { params: slugParams() })
      .then((r) => r.data),

  createWorkOrderFromOrder: (id: string) =>
    apiClient
      .post<ProduccionOrderDetail>(
        `${ORDERS_BASE}/${id}/create-work-order`,
        {},
        { params: slugParams() },
      )
      .then((r) => r.data),

  markOrderReady: (id: string) =>
    apiClient
      .post<ProduccionOrderDetail>(`${ORDERS_BASE}/${id}/mark-ready`, {}, { params: slugParams() })
      .then((r) => r.data),

  cancelOrder: (id: string, payload: CancelOrderPayload) =>
    apiClient
      .post<ProduccionCancelOrderResult>(`${ORDERS_BASE}/${id}/cancel`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  deleteOrder: (id: string) =>
    apiClient.delete(`${ORDERS_BASE}/${id}`, { params: slugParams() }).then(() => undefined),

  listOrderPayments: (id: string) =>
    apiClient
      .get<ProduccionOrderPayments>(`${ORDERS_BASE}/${id}/payments`, { params: slugParams() })
      .then((r) => r.data),

  createOrderPayment: (id: string, payload: CreatePaymentPayload) =>
    apiClient
      .post<ProduccionPaymentResult>(`${ORDERS_BASE}/${id}/payments`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  voidOrderPayment: (id: string, paymentId: string, reason: string | null) =>
    apiClient
      .post<ProduccionPaymentResult>(
        `${ORDERS_BASE}/${id}/payments/${paymentId}/void`,
        reason ? { reason } : {},
        { params: slugParams() },
      )
      .then((r) => r.data),

  getOrderMaterialRequirements: (id: string) =>
    apiClient
      .get<ProduccionMaterialRequirements>(`${ORDERS_BASE}/${id}/material-requirements`, {
        params: slugParams(),
      })
      .then((r) => r.data),

  createOrderPurchaseSuggestion: (id: string) =>
    apiClient
      .post<ProduccionPurchaseSuggestionResult>(
        `${ORDERS_BASE}/${id}/purchase-suggestion`,
        {},
        { params: slugParams() },
      )
      .then((r) => r.data),

  listDeliveries: (params: ListDeliveriesParams = {}) => {
    const sp = new URLSearchParams()
    sp.set('applicationSlug', PRODUCCION_APP_SLUG)
    sp.set('page', String(params.page ?? 1))
    sp.set('limit', String(params.limit ?? 20))
    if (params.search) sp.set('search', params.search)
    if (params.status) sp.set('status', params.status)
    if (params.orderId) sp.set('orderId', params.orderId)
    if (params.from) sp.set('from', params.from)
    if (params.to) sp.set('to', params.to)
    if (params.overdue) sp.set('overdue', 'true')
    return apiClient
      .get<{ data: ProduccionDeliveryListItem[]; total: number }>(`${DELIVERIES_BASE}?${sp}`)
      .then((r) => r.data)
  },

  getDelivery: (id: string) =>
    apiClient
      .get<ProduccionDeliveryDetail>(`${DELIVERIES_BASE}/${id}`, { params: slugParams() })
      .then((r) => r.data),

  createDelivery: (payload: CreateDeliveryPayload) =>
    apiClient
      .post<ProduccionDeliveryDetail>(DELIVERIES_BASE, payload, { params: slugParams() })
      .then((r) => r.data),

  updateDelivery: (id: string, payload: UpdateDeliveryPayload) =>
    apiClient
      .patch<ProduccionDeliveryDetail>(`${DELIVERIES_BASE}/${id}`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  markDelivered: (id: string, payload: MarkDeliveredPayload) =>
    apiClient
      .post<ProduccionDeliveryDetail>(`${DELIVERIES_BASE}/${id}/mark-delivered`, payload, {
        params: slugParams(),
      })
      .then((r) => r.data),

  uploadSignedGuide: (id: string, file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return apiClient
      .post<ProduccionDeliveryDetail>(`${DELIVERIES_BASE}/${id}/signed-guide`, fd, {
        params: slugParams(),
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },

  cancelDelivery: (id: string) =>
    apiClient
      .post<ProduccionDeliveryDetail>(
        `${DELIVERIES_BASE}/${id}/cancel`,
        {},
        { params: slugParams() },
      )
      .then((r) => r.data),

  deleteDelivery: (id: string) =>
    apiClient.delete(`${DELIVERIES_BASE}/${id}`, { params: slugParams() }).then(() => undefined),
}
