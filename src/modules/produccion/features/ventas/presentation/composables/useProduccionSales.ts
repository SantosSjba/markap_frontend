import { produccionSalesRepositoryKey } from '../../application/ports/sales.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import type {
  AddOrderLinePayload,
  AddQuotationLinePayload,
  CancelOrderPayload,
  CreateDeliveryPayload,
  CreatePaymentPayload,
  ListDeliveriesParams,
  ListOrdersParams,
  ListQuotationsParams,
  MarkDeliveredPayload,
  OrderHeaderPayload,
  ProduccionDeliveryDetail,
  ProduccionOrderDetail,
  ProduccionQuotationDetail,
  UpdateDeliveryPayload,
  UpdateOrderHeaderPayload,
  UpdateOrderLinePayload,
  QuotationHeaderPayload,
  UpdateQuotationHeaderPayload,
  UpdateQuotationLinePayload,
} from '../../domain/sales.types'
export const produccionSalesKeys = {
  all: ['produccion-sales', PRODUCCION_APP_SLUG] as const,
  quotations: (p: ListQuotationsParams) => [...produccionSalesKeys.all, 'quotations', p] as const,
  quotation: (id: string) => [...produccionSalesKeys.all, 'quotation', id] as const,
  orders: (p: ListOrdersParams) => [...produccionSalesKeys.all, 'orders', p] as const,
  order: (id: string) => [...produccionSalesKeys.all, 'order', id] as const,
  deliveries: (p: ListDeliveriesParams) => [...produccionSalesKeys.all, 'deliveries', p] as const,
  delivery: (id: string) => [...produccionSalesKeys.all, 'delivery', id] as const,
  payments: (orderId: string) => [...produccionSalesKeys.all, 'order-payments', orderId] as const,
  materials: (orderId: string) => [...produccionSalesKeys.all, 'order-materials', orderId] as const,
  quotationStats: () => [...produccionSalesKeys.all, 'quotation-stats'] as const,
  quotationVersions: (id: string) => [...produccionSalesKeys.all, 'quotation-versions', id] as const,
  orderStats: () => [...produccionSalesKeys.all, 'order-stats'] as const,
}

/** KPIs del listado de cotizaciones (`/produccion-quotations/stats`, mes actual de Lima). */
export function useProduccionQuotationStats() {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: produccionSalesKeys.quotationStats(),
    queryFn: () => produccionSalesApi.getQuotationStats(),
  })
}

/** Historial de versiones de una cotización (raíz y descendientes). */
export function useProduccionQuotationVersions(id: Ref<string>, enabled: Ref<boolean> | boolean = true) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.quotationVersions(id.value)),
    queryFn: () => produccionSalesApi.getQuotationVersions(id.value),
    enabled: computed(() => !!id.value && unref(enabled)),
  })
}

/** KPIs del listado de pedidos (`/produccion-orders/stats`). */
export function useProduccionOrderStats() {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: produccionSalesKeys.orderStats(),
    queryFn: () => produccionSalesApi.getOrderStats(),
  })
}

export function useProduccionQuotationsList(
  params: Ref<ListQuotationsParams>,
  enabled: Ref<boolean> | boolean = true,
) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.quotations(params.value)),
    queryFn: () => produccionSalesApi.listQuotations(params.value),
    enabled: computed(() => unref(enabled)),
  })
}

/** Todas las cotizaciones que cumplen los filtros (sin paginar), para los KPIs del listado. */
export function useProduccionQuotationsAll(
  params: Ref<Omit<ListQuotationsParams, 'page' | 'limit'>>,
  enabled: Ref<boolean> | boolean = true,
) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => [...produccionSalesKeys.all, 'quotations-all', params.value] as const),
    queryFn: () =>
      fetchAllPages(
        (page, limit) => produccionSalesApi.listQuotations({ ...params.value, page, limit }),
        100,
      ),
    staleTime: 30_000,
    enabled: computed(() => unref(enabled)),
  })
}

export function useProduccionQuotationDetail(id: Ref<string> | string) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.quotation(unref(id))),
    queryFn: () => produccionSalesApi.getQuotation(unref(id)),
    enabled: computed(() => !!unref(id)),
  })
}

export function useProduccionOrdersList(
  params: Ref<ListOrdersParams>,
  enabled: Ref<boolean> | boolean = true,
) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.orders(params.value)),
    queryFn: () => produccionSalesApi.listOrders(params.value),
    enabled: computed(() => unref(enabled)),
  })
}

/** Todos los pedidos que cumplen los filtros (sin paginar), para KPIs y selectores. */
export function useProduccionOrdersAll(
  params: Ref<Omit<ListOrdersParams, 'page' | 'limit'>>,
  enabled: Ref<boolean> | boolean = true,
) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => [...produccionSalesKeys.all, 'orders-all', params.value] as const),
    queryFn: () =>
      fetchAllPages((page, limit) => produccionSalesApi.listOrders({ ...params.value, page, limit }), 100),
    staleTime: 30_000,
    enabled: computed(() => unref(enabled)),
  })
}

export function useProduccionOrderPayments(orderId: Ref<string>, enabled: Ref<boolean> | boolean = true) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.payments(orderId.value)),
    queryFn: () => produccionSalesApi.listOrderPayments(orderId.value),
    enabled: computed(() => !!orderId.value && unref(enabled)),
  })
}

export function useProduccionOrderMaterials(orderId: Ref<string>, enabled: Ref<boolean> | boolean = true) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.materials(orderId.value)),
    queryFn: () => produccionSalesApi.getOrderMaterialRequirements(orderId.value),
    enabled: computed(() => !!orderId.value && unref(enabled)),
  })
}

export function useProduccionOrderDetail(id: Ref<string> | string) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.order(unref(id))),
    queryFn: () => produccionSalesApi.getOrder(unref(id)),
    enabled: computed(() => !!unref(id)),
  })
}

export function useProduccionDeliveriesList(
  params: Ref<ListDeliveriesParams>,
  enabled: Ref<boolean> | boolean = true,
) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.deliveries(params.value)),
    queryFn: () => produccionSalesApi.listDeliveries(params.value),
    enabled: computed(() => unref(enabled)),
  })
}

export function useProduccionDeliveryDetail(id: Ref<string> | string) {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionSalesKeys.delivery(unref(id))),
    queryFn: () => produccionSalesApi.getDelivery(unref(id)),
    enabled: computed(() => !!unref(id)),
  })
}

/**
 * Mutaciones de cotización. Las que devuelven el detalle lo dejan en caché (la ficha se
 * actualiza sin otra petición) y marcan como obsoletas las demás vistas del módulo.
 */
export function useQuotationMutations() {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  const qc = useQueryClient()
  const invalidate = () => invalidateModuleQueries(qc, 'produccion')
  const store = (d: ProduccionQuotationDetail) => {
    qc.setQueryData(produccionSalesKeys.quotation(d.id), d)
    void invalidate()
  }
  const onError = (e: unknown) => void markapAlert.toast.error('No se pudo completar', getApiErrorMessage(e))

  const create = useMutation({
    mutationFn: (payload: QuotationHeaderPayload) => produccionSalesApi.createQuotation(payload),
    onSuccess: store,
    onError,
  })

  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateQuotationHeaderPayload }) =>
      produccionSalesApi.updateQuotation(id, payload),
    onSuccess: store,
    onError,
  })

  const addLine = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AddQuotationLinePayload }) =>
      produccionSalesApi.addQuotationLine(id, payload),
    onSuccess: store,
    onError,
  })

  /** Sin toast propio: la tabla de líneas revierte el valor y avisa. */
  const updateLine = useMutation({
    mutationFn: ({
      id,
      lineId,
      payload,
    }: {
      id: string
      lineId: string
      payload: UpdateQuotationLinePayload
    }) => produccionSalesApi.updateQuotationLine(id, lineId, payload),
    onSuccess: store,
  })

  const deleteLine = useMutation({
    mutationFn: ({ id, lineId }: { id: string; lineId: string }) =>
      produccionSalesApi.deleteQuotationLine(id, lineId),
    onSuccess: store,
    onError,
  })

  const reorderLines = useMutation({
    mutationFn: ({ id, lineIds }: { id: string; lineIds: string[] }) =>
      produccionSalesApi.reorderQuotationLines(id, lineIds),
    onSuccess: store,
    onError,
  })

  const send = useMutation({
    mutationFn: (id: string) => produccionSalesApi.sendQuotation(id),
    onSuccess: store,
    onError,
  })

  const accept = useMutation({
    mutationFn: ({ id, createOrder }: { id: string; createOrder: boolean }) =>
      produccionSalesApi.acceptQuotation(id, createOrder),
    onSuccess: (r) => store(r.quotation),
    onError,
  })

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      produccionSalesApi.rejectQuotation(id, reason),
    onSuccess: store,
    onError,
  })

  const newVersion = useMutation({
    mutationFn: (id: string) => produccionSalesApi.newQuotationVersion(id),
    onSuccess: store,
    onError,
  })

  const convertToOrder = useMutation({
    mutationFn: (id: string) => produccionSalesApi.convertQuotationToOrder(id),
    onSuccess: invalidate,
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => produccionSalesApi.deleteQuotation(id),
    onSuccess: (_r, id) => {
      // Sin el detalle en caché no se vuelve a pedir (404) una cotización ya borrada
      qc.removeQueries({ queryKey: produccionSalesKeys.quotation(id) })
      void invalidate()
    },
    onError,
  })

  return {
    create,
    update,
    addLine,
    updateLine,
    deleteLine,
    reorderLines,
    send,
    accept,
    reject,
    newVersion,
    convertToOrder,
    remove,
  }
}

/**
 * Mutaciones del pedido. Las que devuelven el detalle lo dejan en caché. `confirm`, `cancel`
 * no muestran toast propio: la ficha decide (aviso sin adelanto, 409 de devolución).
 */
export function useOrderMutations() {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  const qc = useQueryClient()
  const invalidate = () => invalidateModuleQueries(qc, 'produccion')
  const store = (d: ProduccionOrderDetail) => {
    qc.setQueryData(produccionSalesKeys.order(d.id), d)
    void invalidate()
  }
  const onError = (e: unknown) => void markapAlert.toast.error('No se pudo completar', getApiErrorMessage(e))

  const create = useMutation({
    mutationFn: (payload: OrderHeaderPayload) => produccionSalesApi.createOrder(payload),
    onSuccess: store,
    onError,
  })

  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateOrderHeaderPayload }) =>
      produccionSalesApi.updateOrder(id, payload),
    onSuccess: store,
    onError,
  })

  const addLine = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AddOrderLinePayload }) =>
      produccionSalesApi.addOrderLine(id, payload),
    onSuccess: store,
    onError,
  })

  /** Sin toast propio: la tabla de líneas revierte el valor y avisa. */
  const updateLine = useMutation({
    mutationFn: ({ id, lineId, payload }: { id: string; lineId: string; payload: UpdateOrderLinePayload }) =>
      produccionSalesApi.updateOrderLine(id, lineId, payload),
    onSuccess: store,
  })

  const deleteLine = useMutation({
    mutationFn: ({ id, lineId }: { id: string; lineId: string }) => produccionSalesApi.deleteOrderLine(id, lineId),
    onSuccess: store,
    onError,
  })

  const confirm = useMutation({
    mutationFn: (id: string) => produccionSalesApi.confirmOrder(id),
    onSuccess: store,
    onError,
  })

  const createWorkOrder = useMutation({
    mutationFn: (id: string) => produccionSalesApi.createWorkOrderFromOrder(id),
    onSuccess: store,
    onError,
  })

  const markReady = useMutation({
    mutationFn: (id: string) => produccionSalesApi.markOrderReady(id),
    onSuccess: store,
    onError,
  })

  /** Sin toast: el modal lee el 409 `requiresRefundDecision`. */
  const cancel = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CancelOrderPayload }) =>
      produccionSalesApi.cancelOrder(id, payload),
    onSuccess: (r) => store(r.order),
  })

  const remove = useMutation({
    mutationFn: (id: string) => produccionSalesApi.deleteOrder(id),
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: produccionSalesKeys.order(id) })
      void invalidate()
    },
    onError,
  })

  const createPayment = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CreatePaymentPayload }) =>
      produccionSalesApi.createOrderPayment(id, payload),
    onSuccess: invalidate,
    onError,
  })

  const voidPayment = useMutation({
    mutationFn: ({ id, paymentId, reason }: { id: string; paymentId: string; reason: string | null }) =>
      produccionSalesApi.voidOrderPayment(id, paymentId, reason),
    onSuccess: invalidate,
    onError,
  })

  const purchaseSuggestion = useMutation({
    mutationFn: (id: string) => produccionSalesApi.createOrderPurchaseSuggestion(id),
    onSuccess: invalidate,
    onError,
  })

  return {
    create,
    update,
    addLine,
    updateLine,
    deleteLine,
    confirm,
    createWorkOrder,
    markReady,
    cancel,
    remove,
    createPayment,
    voidPayment,
    purchaseSuggestion,
  }
}

export function useDeliveryMutations() {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  const qc = useQueryClient()
  const invalidate = () => invalidateModuleQueries(qc, 'produccion')
  const store = (d: ProduccionDeliveryDetail) => {
    qc.setQueryData(produccionSalesKeys.delivery(d.id), d)
    void invalidate()
  }
  const onError = (e: unknown) => void markapAlert.toast.error('No se pudo completar', getApiErrorMessage(e))

  const create = useMutation({
    mutationFn: (payload: CreateDeliveryPayload) => produccionSalesApi.createDelivery(payload),
    onSuccess: store,
    onError,
  })

  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDeliveryPayload }) =>
      produccionSalesApi.updateDelivery(id, payload),
    onSuccess: store,
    onError,
  })

  /** Sin toast: el modal lee el 409 `requiresBalanceOverride`. */
  const markDelivered = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: MarkDeliveredPayload }) =>
      produccionSalesApi.markDelivered(id, payload),
    onSuccess: store,
  })

  /** Sin toast de error: quien llama decide el mensaje (el modal de entrega avisa que la entrega sí quedó marcada). */
  const uploadSignedGuide = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => produccionSalesApi.uploadSignedGuide(id, file),
    onSuccess: store,
  })

  const cancel = useMutation({
    mutationFn: (id: string) => produccionSalesApi.cancelDelivery(id),
    onSuccess: store,
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => produccionSalesApi.deleteDelivery(id),
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: produccionSalesKeys.delivery(id) })
      void invalidate()
    },
    onError,
  })

  return { create, update, markDelivered, uploadSignedGuide, cancel, remove }
}

export function useOpenProduccionQuotationPdf() {
  const produccionSalesApi = useService(produccionSalesRepositoryKey)
  return async function openProduccionQuotationPdf(id: string): Promise<void> {
    try {
      const html = await produccionSalesApi.fetchQuotationPdfHtml(id)
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      window.setTimeout(() => URL.revokeObjectURL(url), 120_000)
      void markapAlert.toast.info('Use Imprimir → Guardar como PDF en el navegador.')
    } catch (err) {
      void markapAlert.toast.error('No se pudo abrir la cotización', getApiErrorMessage(err))
    }
  }
}
