import { arquitecturaFinanceRepositoryKey as repoKey } from '../../application/ports/finance.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { ARQUITECTURA_APP_SLUG } from '../../../../config/app.constants'
import type {
  CreateFinancePaymentPayload,
  CreateFinanceSchedulePayload,
  UpdateFinancePaymentPayload,
  UpdateFinanceSchedulePayload,
} from '../../domain/finance.types'
export const arquitecturaFinanceKeys = {
  all: ['arquitectura-finance', ARQUITECTURA_APP_SLUG] as const,
  overview: (projectId: string) => [...arquitecturaFinanceKeys.all, 'overview', projectId] as const,
}

function invalidateFinance(qc: ReturnType<typeof useQueryClient>, _projectId: string) {
  return invalidateModuleQueries(qc, 'arquitectura')
}

export function useArquitecturaFinanceOverview(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const pid = () => unref(projectId)
  return useQuery({
    queryKey: computed(() => arquitecturaFinanceKeys.overview(pid())),
    queryFn: () => repo.getOverview(pid()),
    enabled: computed(() => !!pid()),
  })
}

export function useCreateFinanceSchedule(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateFinanceSchedulePayload) =>
      repo.createSchedule(unref(projectId), payload),
    onSuccess: async () => {
      await invalidateFinance(qc, unref(projectId))
      void markapAlert.toast.success('Programación registrada')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo guardar', getApiErrorMessage(err)),
  })
}

export function useUpdateFinanceSchedule(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      scheduleId,
      payload,
    }: {
      scheduleId: string
      payload: UpdateFinanceSchedulePayload
    }) => repo.updateSchedule(unref(projectId), scheduleId, payload),
    onSuccess: async () => {
      await invalidateFinance(qc, unref(projectId))
      void markapAlert.toast.success('Actualizado')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(err)),
  })
}

export function useDeleteFinanceSchedule(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (scheduleId: string) => repo.deleteSchedule(unref(projectId), scheduleId),
    onSuccess: async () => {
      await invalidateFinance(qc, unref(projectId))
      void markapAlert.toast.success('Eliminado')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err)),
  })
}

export function useCreateFinancePayment(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateFinancePaymentPayload) =>
      repo.createPayment(unref(projectId), payload),
    onSuccess: async () => {
      await invalidateFinance(qc, unref(projectId))
      void markapAlert.toast.success('Cobro registrado')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo registrar el pago', getApiErrorMessage(err)),
  })
}

export function useUpdateFinancePayment(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      paymentId,
      payload,
    }: {
      paymentId: string
      payload: UpdateFinancePaymentPayload
    }) => repo.updatePayment(unref(projectId), paymentId, payload),
    onSuccess: async () => {
      await invalidateFinance(qc, unref(projectId))
      void markapAlert.toast.success('Cobro actualizado')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(err)),
  })
}

export function useDeleteFinancePayment(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (paymentId: string) => repo.deletePayment(unref(projectId), paymentId),
    onSuccess: async () => {
      await invalidateFinance(qc, unref(projectId))
      void markapAlert.toast.success('Cobro eliminado')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err)),
  })
}
