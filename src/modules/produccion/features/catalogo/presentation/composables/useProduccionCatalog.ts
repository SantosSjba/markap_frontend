import { produccionCatalogRepositoryKey as repoKey } from '../../application/ports/catalog.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import type {
  CreateProduccionFurniturePayload,
  FurnitureCostingQuery,
  ListProduccionFurnitureParams,
  UpdateProduccionFurniturePayload,
} from '../../domain/catalog.types'
export const produccionCatalogKeys = {
  all: ['produccion-furniture', PRODUCCION_APP_SLUG] as const,
  list: (p: ListProduccionFurnitureParams) => [...produccionCatalogKeys.all, 'list', p] as const,
  stats: () => [...produccionCatalogKeys.all, 'stats'] as const,
  detail: (id: string) => [...produccionCatalogKeys.all, 'detail', id] as const,
  costing: (id: string, q: FurnitureCostingQuery) =>
    [...produccionCatalogKeys.all, 'costing', id, q] as const,
}

export function useProduccionCatalogList(params: Ref<ListProduccionFurnitureParams>) {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: computed(() => produccionCatalogKeys.list(params.value)),
    queryFn: () => repo.getList(params.value),
  })
}

export function useProduccionCatalogStats() {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: produccionCatalogKeys.stats(),
    queryFn: () => repo.getStats(),
  })
}

export function useProduccionCatalogDetail(id: Ref<string> | string) {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: computed(() => produccionCatalogKeys.detail(unref(id))),
    queryFn: () => repo.getById(unref(id)),
    enabled: computed(() => !!unref(id)),
  })
}

export function useCreateProduccionCatalogItem() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateProduccionFurniturePayload) => repo.create(payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'produccion')
      void markapAlert.toast.success('Mueble creado')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo crear el mueble', getApiErrorMessage(err))
    },
  })
}

export function useUpdateProduccionCatalogItem(id: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateProduccionFurniturePayload) => repo.update(unref(id), payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'produccion')
      void markapAlert.toast.success('Mueble guardado')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo guardar', getApiErrorMessage(err))
    },
  })
}

export function useDeleteProduccionCatalogItem() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (itemId: string) => repo.delete(itemId),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'produccion')
      void markapAlert.toast.success('Mueble eliminado')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err))
    },
  })
}

/** Costeo con precio sugerido; se desactiva (`enabled`) mientras el formulario no sea válido. */
export function useProduccionFurnitureCostingPreview(
  id: Ref<string> | string,
  query: Ref<FurnitureCostingQuery>,
  enabled: Ref<boolean> | boolean = true,
) {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: computed(() => produccionCatalogKeys.costing(unref(id), query.value)),
    queryFn: () => repo.getCosting(unref(id), query.value),
    enabled: computed(() => !!unref(id) && unref(enabled)),
    retry: false,
  })
}

export function usePromoteProduccionCatalogItem() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, category }: { id: string; category: string }) => repo.promote(id, category),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'produccion')
      void markapAlert.toast.success('Mueble guardado en el catálogo')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo guardar en el catálogo', getApiErrorMessage(err))
    },
  })
}
