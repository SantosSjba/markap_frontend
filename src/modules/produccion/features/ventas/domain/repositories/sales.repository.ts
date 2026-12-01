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
} from '../sales.types'
export interface ProduccionSalesRepository {
  listQuotations: (
    params?: ListQuotationsParams,
  ) => Promise<{ data: ProduccionQuotationListItem[]; total: number }>
  getQuotation: (id: string) => Promise<ProduccionQuotationDetail>
  getQuotationStats: () => Promise<ProduccionQuotationStats>
  getQuotationVersions: (id: string) => Promise<ProduccionQuotationVersion[]>
  getOrderStats: () => Promise<ProduccionOrderStats>
  createQuotation: (payload: QuotationHeaderPayload) => Promise<ProduccionQuotationDetail>
  updateQuotation: (
    id: string,
    payload: UpdateQuotationHeaderPayload,
  ) => Promise<ProduccionQuotationDetail>
  addQuotationLine: (
    id: string,
    payload: AddQuotationLinePayload,
  ) => Promise<ProduccionQuotationDetail>
  updateQuotationLine: (
    id: string,
    lineId: string,
    payload: UpdateQuotationLinePayload,
  ) => Promise<ProduccionQuotationDetail>
  deleteQuotationLine: (id: string, lineId: string) => Promise<ProduccionQuotationDetail>
  reorderQuotationLines: (id: string, lineIds: string[]) => Promise<ProduccionQuotationDetail>
  sendQuotation: (id: string) => Promise<ProduccionQuotationDetail>
  acceptQuotation: (id: string, createOrder: boolean) => Promise<AcceptQuotationResult>
  rejectQuotation: (id: string, reason: string) => Promise<ProduccionQuotationDetail>
  newQuotationVersion: (id: string) => Promise<ProduccionQuotationDetail>
  convertQuotationToOrder: (id: string) => Promise<ProduccionOrderDetail>
  deleteQuotation: (id: string) => Promise<undefined>
  fetchQuotationPdfHtml: (id: string) => Promise<string>
  listOrders: (
    params?: ListOrdersParams,
  ) => Promise<{ data: ProduccionOrderListItem[]; total: number }>
  getOrder: (id: string) => Promise<ProduccionOrderDetail>
  createOrder: (payload: OrderHeaderPayload) => Promise<ProduccionOrderDetail>
  updateOrder: (id: string, payload: UpdateOrderHeaderPayload) => Promise<ProduccionOrderDetail>
  addOrderLine: (id: string, payload: AddOrderLinePayload) => Promise<ProduccionOrderDetail>
  updateOrderLine: (
    id: string,
    lineId: string,
    payload: UpdateOrderLinePayload,
  ) => Promise<ProduccionOrderDetail>
  deleteOrderLine: (id: string, lineId: string) => Promise<ProduccionOrderDetail>
  confirmOrder: (id: string) => Promise<ProduccionOrderDetail>
  createWorkOrderFromOrder: (id: string) => Promise<ProduccionOrderDetail>
  markOrderReady: (id: string) => Promise<ProduccionOrderDetail>
  cancelOrder: (id: string, payload: CancelOrderPayload) => Promise<ProduccionCancelOrderResult>
  deleteOrder: (id: string) => Promise<undefined>
  listOrderPayments: (id: string) => Promise<ProduccionOrderPayments>
  createOrderPayment: (id: string, payload: CreatePaymentPayload) => Promise<ProduccionPaymentResult>
  voidOrderPayment: (
    id: string,
    paymentId: string,
    reason: string | null,
  ) => Promise<ProduccionPaymentResult>
  getOrderMaterialRequirements: (id: string) => Promise<ProduccionMaterialRequirements>
  createOrderPurchaseSuggestion: (id: string) => Promise<ProduccionPurchaseSuggestionResult>
  listDeliveries: (
    params?: ListDeliveriesParams,
  ) => Promise<{ data: ProduccionDeliveryListItem[]; total: number }>
  getDelivery: (id: string) => Promise<ProduccionDeliveryDetail>
  createDelivery: (payload: CreateDeliveryPayload) => Promise<ProduccionDeliveryDetail>
  updateDelivery: (id: string, payload: UpdateDeliveryPayload) => Promise<ProduccionDeliveryDetail>
  markDelivered: (id: string, payload: MarkDeliveredPayload) => Promise<ProduccionDeliveryDetail>
  /** Adjunta (o reemplaza) la guía firmada: multipart con `file` (10 MB; PDF, imágenes u Office). */
  uploadSignedGuide: (id: string, file: File) => Promise<ProduccionDeliveryDetail>
  cancelDelivery: (id: string) => Promise<ProduccionDeliveryDetail>
  deleteDelivery: (id: string) => Promise<undefined>
}
