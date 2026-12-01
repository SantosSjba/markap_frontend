import { contabilidadClosingRepositoryKey as closingRepositoryKey } from '../../application/ports/contabilidad-closing.port'
import { useService } from '@shared/presentation/di/services'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
export const contabilidadClosingKeys = {
  root: ['contabilidad-closing'] as const,
  preview: (periodId?: string) => [...contabilidadClosingKeys.root, 'preview', periodId] as const,
  fx: (periodId?: string) => [...contabilidadClosingKeys.root, 'fx', periodId] as const,
}

export function useContabilidadClosingPreview(periodId: Ref<string | undefined>) {
  const closingRepository = useService(closingRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadClosingKeys.preview(periodId.value)),
    queryFn: () => closingRepository.getPreview(periodId.value!),
    enabled: computed(() => Boolean(periodId.value)),
    staleTime: 5_000,
  })
}

export function useContabilidadClosePeriod() {
  const closingRepository = useService(closingRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { periodId: string; revalueFx?: boolean }) =>
      closingRepository.closePeriod(args.periodId, { revalueFx: args.revalueFx }),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success(`${result.label} cerrado`)
    },
    onError: (e) => void markapAlert.toast.error('No se pudo cerrar el periodo', getApiErrorMessage(e)),
  })
}

export function useContabilidadReopenPeriod() {
  const closingRepository = useService(closingRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { periodId: string; reason: string }) =>
      closingRepository.reopenPeriod(args.periodId, args.reason),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success(`${result.label} reabierto`)
    },
  })
}

export function useContabilidadPostFxRevaluation() {
  const closingRepository = useService(closingRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (periodId: string) => closingRepository.postFxRevaluation(periodId),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success(
        result.journalEntryId ? 'Diferencia de cambio registrada' : 'No había diferencia de cambio que registrar',
      )
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar la diferencia de cambio', getApiErrorMessage(e)),
  })
}
