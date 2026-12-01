import { contabilidadConfigRepositoryKey } from '../../application/ports/contabilidad-config.port'
import { useService } from '@shared/presentation/di/services'
import { computed, type Ref } from 'vue'
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/vue-query'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import type {
  ContabilidadAppSettingsDTO,
  ContabilidadCompanyProfileDTO,
} from '../../domain/config.types'
import type {
  CreateContabilidadLegalEntityBody,
  UpdateContabilidadLegalEntityBody,
} from '../../../../domain/legal-entity.types'
import { useContabilidadContext } from '../../../../presentation/composables/useContabilidadContext'
export const contabilidadConfigKeys = {
  root: ['contabilidad-config'] as const,
  bootstrap: () => [...contabilidadConfigKeys.root, 'bootstrap'] as const,
  taxParameters: (date: string) => [...contabilidadConfigKeys.root, 'tax-parameters', date] as const,
  legalEntities: () => [...contabilidadConfigKeys.root, 'legal-entities'] as const,
}

export function invalidateContabilidadConfigCache(qc: QueryClient) {
  return invalidateModuleQueries(qc, 'contabilidad')
}

export function useContabilidadConfigBootstrap() {
  const contabilidadConfigRepository = useService(contabilidadConfigRepositoryKey)
  return useQuery({
    queryKey: contabilidadConfigKeys.bootstrap(),
    queryFn: () => contabilidadConfigRepository.bootstrap(),
    staleTime: 30_000,
  })
}

export function useContabilidadSaveCompany() {
  const contabilidadConfigRepository = useService(contabilidadConfigRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Partial<ContabilidadCompanyProfileDTO>) =>
      contabilidadConfigRepository.updateCompany(body),
    onSuccess: async () => {
      await invalidateContabilidadConfigCache(qc)
      void markapAlert.toast.success('Datos de empresa actualizados')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo guardar', getApiErrorMessage(e)),
  })
}

export function useContabilidadSaveSettings() {
  const contabilidadConfigRepository = useService(contabilidadConfigRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Partial<ContabilidadAppSettingsDTO>) =>
      contabilidadConfigRepository.updateSettings(body),
    onSuccess: async () => {
      await invalidateContabilidadConfigCache(qc)
      void markapAlert.toast.success('Parámetros tributarios actualizados')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo guardar', getApiErrorMessage(e)),
  })
}

export function useContabilidadPatchDocumentSeries() {
  const contabilidadConfigRepository = useService(contabilidadConfigRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: {
      seriesKey: string
      body: { sunatSeries?: string; lastNumber?: number; padLength?: number; isActive?: boolean }
    }) => contabilidadConfigRepository.patchDocumentSeries(args.seriesKey, args.body),
    onSuccess: async () => {
      await invalidateContabilidadConfigCache(qc)
      void markapAlert.toast.success('Serie documental actualizada')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo guardar', getApiErrorMessage(e)),
  })
}

/** UIT e IGV/IPM vigentes a la fecha indicada (solo lectura). */
export function useContabilidadTaxParameters(date: Ref<string>) {
  const contabilidadConfigRepository = useService(contabilidadConfigRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadConfigKeys.taxParameters(date.value)),
    queryFn: () => contabilidadConfigRepository.taxParameters(date.value),
    staleTime: 60_000,
    retry: false,
  })
}

/** Empresas (RUC) del módulo, incluidas las inactivas (para la configuración). */
export function useContabilidadLegalEntities() {
  const contabilidadConfigRepository = useService(contabilidadConfigRepositoryKey)
  return useQuery({
    queryKey: contabilidadConfigKeys.legalEntities(),
    queryFn: () => contabilidadConfigRepository.listLegalEntities(true),
    staleTime: 30_000,
  })
}

/** Alta / edición de empresa (RUC validado en el servidor con el dígito verificador). */
export function useContabilidadSaveLegalEntity() {
  const contabilidadConfigRepository = useService(contabilidadConfigRepositoryKey)
  const qc = useQueryClient()
  const ctx = useContabilidadContext()
  return useMutation({
    mutationFn: (args:
      | { id?: undefined; body: CreateContabilidadLegalEntityBody }
      | { id: string; body: UpdateContabilidadLegalEntityBody }) =>
      args.id
        ? contabilidadConfigRepository.updateLegalEntity(args.id, args.body)
        : contabilidadConfigRepository.createLegalEntity(args.body as CreateContabilidadLegalEntityBody),
    onSuccess: async (_data, args) => {
      await invalidateContabilidadConfigCache(qc)
      // Refresca la lista de empresas de la barra de contexto.
      void ctx.retryInit().catch(() => undefined)
      void markapAlert.toast.success(args.id ? 'Empresa actualizada' : 'Empresa registrada')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo guardar la empresa', getApiErrorMessage(e)),
  })
}
