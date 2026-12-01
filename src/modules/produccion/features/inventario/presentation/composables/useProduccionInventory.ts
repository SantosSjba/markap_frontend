import { produccionInventoryRepositoryKey } from '../../application/ports/inventory.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import type {
  CreateMaterialPayload,
  CreateMovementPayload,
  ListMaterialsParams,
  ListMovementsParams,
  UpdateMaterialPayload,
} from '../../domain/inventory.types'
export const produccionInventoryKeys = {
  all: ['produccion-inventory', PRODUCCION_APP_SLUG] as const,
  materials: (p: ListMaterialsParams) => [...produccionInventoryKeys.all, 'materials', p] as const,
  stats: () => [...produccionInventoryKeys.all, 'stats'] as const,
  movements: (p: ListMovementsParams) => [...produccionInventoryKeys.all, 'movements', p] as const,
  materialSuppliers: (id: string) => [...produccionInventoryKeys.all, 'material-suppliers', id] as const,
}

export function useProduccionMaterialsList(params: Ref<ListMaterialsParams>) {
  const produccionInventoryApi = useService(produccionInventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionInventoryKeys.materials(params.value)),
    queryFn: () => produccionInventoryApi.listMaterials(params.value),
  })
}

/**
 * Todos los materiales (página por página) para selectores: sin el tope de 100 de un listado.
 * Devuelve `{ data, total }` como un listado normal.
 */
export function useProduccionAllMaterials(params: Ref<Omit<ListMaterialsParams, 'page' | 'limit'>>) {
  const produccionInventoryApi = useService(produccionInventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => [...produccionInventoryKeys.all, 'materials', 'all', params.value] as const),
    queryFn: async () => {
      const data = await fetchAllPages(
        (page, limit) => produccionInventoryApi.listMaterials({ ...params.value, page, limit }),
        100,
      )
      return { data, total: data.length }
    },
    staleTime: 30_000,
  })
}

export function useProduccionInventoryStats() {
  const produccionInventoryApi = useService(produccionInventoryRepositoryKey)
  return useQuery({
    queryKey: produccionInventoryKeys.stats(),
    queryFn: () => produccionInventoryApi.getStats(),
  })
}

export function useProduccionMaterialSuppliers(materialId: Ref<string | null | undefined>) {
  const produccionInventoryApi = useService(produccionInventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionInventoryKeys.materialSuppliers(materialId.value ?? '')),
    queryFn: () => produccionInventoryApi.getMaterialSuppliers(materialId.value!),
    enabled: computed(() => !!materialId.value),
  })
}

export function useProduccionMovementsList(params: Ref<ListMovementsParams>) {
  const produccionInventoryApi = useService(produccionInventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => produccionInventoryKeys.movements(params.value)),
    queryFn: () => produccionInventoryApi.listMovements(params.value),
  })
}

export function useMaterialMutations() {
  const produccionInventoryApi = useService(produccionInventoryRepositoryKey)
  const qc = useQueryClient()
  const invalidate = () => invalidateModuleQueries(qc, 'produccion')

  const create = useMutation({
    mutationFn: (payload: CreateMaterialPayload) => produccionInventoryApi.createMaterial(payload),
    onSuccess: async () => {
      await invalidate()
      void markapAlert.toast.success('Material creado')
    },
    onError: (err) => {
      void markapAlert.toast.error('Error', getApiErrorMessage(err))
    },
  })
  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateMaterialPayload }) =>
      produccionInventoryApi.updateMaterial(id, payload),
    onSuccess: async () => {
      await invalidate()
      void markapAlert.toast.success('Material actualizado')
    },
    onError: (err) => {
      void markapAlert.toast.error('Error', getApiErrorMessage(err))
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => produccionInventoryApi.deleteMaterial(id),
    onSuccess: async () => {
      await invalidate()
      void markapAlert.toast.success('Material eliminado')
    },
    onError: (err) => {
      void markapAlert.toast.error('Error', getApiErrorMessage(err))
    },
  })

  return { create, update, remove }
}

export function useMovementMutations() {
  const produccionInventoryApi = useService(produccionInventoryRepositoryKey)
  const qc = useQueryClient()
  const invalidate = () => invalidateModuleQueries(qc, 'produccion')

  return useMutation({
    mutationFn: (payload: CreateMovementPayload) => produccionInventoryApi.createMovement(payload),
    onSuccess: async (result) => {
      await invalidate()
      void markapAlert.toast.success('Movimiento registrado')
      // El backend permite stock negativo y avisa con `warnings`
      if (result.warnings?.length) {
        void markapAlert.toast.warning('Atención', result.warnings.join(' '))
      }
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo registrar el movimiento', getApiErrorMessage(err))
    },
  })
}
