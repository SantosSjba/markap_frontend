import { produccionWorkOrdersRepositoryKey } from '../../application/ports/work-orders.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import type {
  ConsumeMaterialsPayload,
  CreateStockWorkOrderPayload,
  ListWorkOrdersParams,
  ProduccionWorkOrderDetail,
  ReturnMaterialsPayload,
  UpdateWorkOrderHeaderPayload,
  UpdateWorkOrderStagePayload,
  WorkOrderExpensePayload,
  WorkOrderLaborLogPayload,
  WorkOrderMaterialLinePayload,
} from '../../domain/work-orders.types'

export const produccionWorkOrdersKeys = {
  all: ['produccion-work-orders', PRODUCCION_APP_SLUG] as const,
  list: (p: ListWorkOrdersParams) => [...produccionWorkOrdersKeys.all, 'list', p] as const,
  stats: () => [...produccionWorkOrdersKeys.all, 'stats'] as const,
  detail: (id: string) => [...produccionWorkOrdersKeys.all, 'detail', id] as const,
  costSummary: (id: string) => [...produccionWorkOrdersKeys.all, 'cost-summary', id] as const,
  proposal: (id: string) => [...produccionWorkOrdersKeys.all, 'proposal', id] as const,
}

export function useProduccionWorkOrdersList(params: Ref<ListWorkOrdersParams>) {
  const repo = useService(produccionWorkOrdersRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionWorkOrdersKeys.list(params.value)),
    queryFn: () => repo.list(params.value),
  })
}

export function useProduccionWorkOrderStats() {
  const repo = useService(produccionWorkOrdersRepositoryKey)
  return useQuery({ queryKey: produccionWorkOrdersKeys.stats(), queryFn: () => repo.getStats() })
}

export function useProduccionWorkOrderDetail(id: Ref<string> | string) {
  const repo = useService(produccionWorkOrdersRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionWorkOrdersKeys.detail(unref(id))),
    queryFn: () => repo.getById(unref(id)),
    enabled: computed(() => !!unref(id)),
  })
}

export function useProduccionWorkOrderCostSummary(id: Ref<string> | string) {
  const repo = useService(produccionWorkOrdersRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionWorkOrdersKeys.costSummary(unref(id))),
    queryFn: () => repo.getCostSummary(unref(id)),
    enabled: computed(() => !!unref(id)),
  })
}

/** Propuesta de consumo: se pide al abrir el modal y siempre fresca. */
export function useProduccionConsumptionProposal(id: Ref<string>, enabled: Ref<boolean>) {
  const repo = useService(produccionWorkOrdersRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionWorkOrdersKeys.proposal(id.value)),
    queryFn: () => repo.proposeConsumption(id.value),
    enabled: computed(() => !!id.value && enabled.value),
    staleTime: 0,
    gcTime: 0,
  })
}

const onError = (title: string) => (err: unknown) => {
  void markapAlert.toast.error(title, getApiErrorMessage(err))
}

/** Escrituras de OT. Las que devuelven el detalle lo dejan en caché y luego invalidan el módulo. */
export function useWorkOrderMutations() {
  const repo = useService(produccionWorkOrdersRepositoryKey)
  const qc = useQueryClient()
  const invalidate = () => invalidateModuleQueries(qc, 'produccion')
  const setDetail = (d: ProduccionWorkOrderDetail) => qc.setQueryData(produccionWorkOrdersKeys.detail(d.id), d)
  const afterDetail = async (d: ProduccionWorkOrderDetail) => {
    setDetail(d)
    await invalidate()
  }

  const createStock = useMutation({
    mutationFn: (payload: CreateStockWorkOrderPayload) => repo.createStock(payload),
    onSuccess: async (d) => {
      await afterDetail(d)
      void markapAlert.toast.success(`OT ${d.code} creada`)
    },
    onError: onError('No se pudo crear la OT'),
  })
  const updateHeader = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateWorkOrderHeaderPayload }) => repo.updateHeader(id, payload),
    onSuccess: async (d) => {
      await afterDetail(d)
      void markapAlert.toast.success('OT guardada')
    },
    onError: onError('No se pudo guardar'),
  })
  const start = useMutation({
    mutationFn: (id: string) => repo.start(id),
    onSuccess: async (d) => {
      await afterDetail(d)
      void markapAlert.toast.success('Producción iniciada')
    },
    onError: onError('No se pudo iniciar'),
  })
  const updateStage = useMutation({
    mutationFn: ({ id, stageId, payload }: { id: string; stageId: string; payload: UpdateWorkOrderStagePayload }) =>
      repo.updateStage(id, stageId, payload),
    onSuccess: afterDetail,
    onError: onError('No se pudo actualizar la etapa'),
  })
  /** Tablero: marca como hecha la etapa actual (lee el detalle para obtener su id). */
  const advanceStage = useMutation({
    mutationFn: async (id: string) => {
      const d = await repo.getById(id)
      const stage = d.stages.find((s) => s.stageKey === d.currentStageKey) ?? d.stages.find((s) => s.status !== 'DONE')
      if (!stage) throw new Error('Todas las etapas ya están completas')
      return repo.updateStage(id, stage.id, { markDone: true })
    },
    onSuccess: async (d) => {
      await afterDetail(d)
      void markapAlert.toast.success(d.currentStageLabel ? `Pasa a ${d.currentStageLabel}` : 'Etapas completas: ya se puede cerrar')
    },
    onError: onError('No se pudo avanzar la etapa'),
  })
  // Cerrar/cancelar: el llamador maneja el 409 y las ofertas siguientes
  const close = useMutation({
    mutationFn: ({ id, producedQty }: { id: string; producedQty?: number }) => repo.close(id, producedQty),
    onSuccess: async (r) => {
      await afterDetail(r.workOrder)
    },
  })
  const cancel = useMutation({
    mutationFn: (id: string) => repo.cancel(id),
    onSuccess: async (r) => {
      await afterDetail(r.workOrder)
    },
    onError: onError('No se pudo cancelar'),
  })
  const remove = useMutation({
    mutationFn: (id: string) => repo.delete(id),
    onSuccess: async () => {
      await invalidate()
      void markapAlert.toast.success('OT eliminada')
    },
    onError: onError('No se pudo eliminar'),
  })
  const consume = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ConsumeMaterialsPayload }) => repo.consumeMaterials(id, payload),
    onSuccess: async (r) => {
      await afterDetail(r.workOrder)
    },
    onError: onError('No se pudo registrar el consumo'),
  })
  const returnMaterials = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReturnMaterialsPayload }) => repo.returnMaterials(id, payload),
    onSuccess: async (r) => {
      await afterDetail(r.workOrder)
      void markapAlert.toast.success('Devolución registrada')
    },
    onError: onError('No se pudo registrar la devolución'),
  })
  const saveMaterialLine = useMutation({
    mutationFn: ({ id, lineId, payload }: { id: string; lineId?: string | null; payload: WorkOrderMaterialLinePayload }) =>
      lineId ? repo.updateMaterialLine(id, lineId, payload) : repo.addMaterialLine(id, payload),
    onSuccess: async (d) => {
      await afterDetail(d)
      void markapAlert.toast.success('Material guardado')
    },
    onError: onError('No se pudo guardar el material'),
  })
  const deleteMaterialLine = useMutation({
    mutationFn: ({ id, lineId }: { id: string; lineId: string }) => repo.deleteMaterialLine(id, lineId),
    onSuccess: afterDetail,
    onError: onError('No se pudo quitar el material'),
  })
  const saveLaborLog = useMutation({
    mutationFn: ({ id, logId, payload }: { id: string; logId?: string | null; payload: WorkOrderLaborLogPayload }) =>
      logId ? repo.updateLaborLog(id, logId, payload) : repo.addLaborLog(id, payload),
    onSuccess: async (d) => {
      await afterDetail(d)
      void markapAlert.toast.success('Horas guardadas')
    },
    onError: onError('No se pudieron guardar las horas'),
  })
  const deleteLaborLog = useMutation({
    mutationFn: ({ id, logId }: { id: string; logId: string }) => repo.deleteLaborLog(id, logId),
    onSuccess: afterDetail,
    onError: onError('No se pudo quitar el registro'),
  })
  const saveExpense = useMutation({
    mutationFn: ({ id, expenseId, payload }: { id: string; expenseId?: string | null; payload: WorkOrderExpensePayload }) =>
      expenseId ? repo.updateExpense(id, expenseId, payload) : repo.addExpense(id, payload),
    onSuccess: async (d) => {
      await afterDetail(d)
      void markapAlert.toast.success('Gasto guardado')
    },
    onError: onError('No se pudo guardar el gasto'),
  })
  const deleteExpense = useMutation({
    mutationFn: ({ id, expenseId }: { id: string; expenseId: string }) => repo.deleteExpense(id, expenseId),
    onSuccess: afterDetail,
    onError: onError('No se pudo quitar el gasto'),
  })

  return {
    createStock,
    updateHeader,
    start,
    updateStage,
    advanceStage,
    close,
    cancel,
    remove,
    consume,
    returnMaterials,
    saveMaterialLine,
    deleteMaterialLine,
    saveLaborLog,
    deleteLaborLog,
    saveExpense,
    deleteExpense,
  }
}
