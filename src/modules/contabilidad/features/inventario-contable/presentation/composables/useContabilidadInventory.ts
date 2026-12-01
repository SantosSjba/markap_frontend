import { contabilidadInventoryRepositoryKey as inventoryRepositoryKey } from '../../application/ports/contabilidad-inventory.port'
import { useService } from '@shared/presentation/di/services'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { triggerBlobDownload } from '@shared/presentation/downloads/download-blob'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { activeLegalEntityIdRef } from '../../../../config/api-scope'
import type {
  CreateInventoryItemBody,
  CreateInventoryMovementBody,
  InventoryKardexWindow,
  InventoryValuedParams,
  UpdateInventoryItemBody,
} from '../../domain/inventory.types'
import type { InventoryFileDownload } from '../../domain/repositories/contabilidad-inventory.repository'

export const contabilidadInventoryKeys = {
  root: ['contabilidad-inventory'] as const,
  catalog: () => [...contabilidadInventoryKeys.root, 'catalog'] as const,
  items: (entity: string | undefined, params: Record<string, string | undefined>) =>
    [...contabilidadInventoryKeys.root, 'items', entity, params] as const,
  movements: (entity: string | undefined, params: Record<string, string | undefined>) =>
    [...contabilidadInventoryKeys.root, 'movements', entity, params] as const,
  kardex: (itemId: string | undefined, window: InventoryKardexWindow) =>
    [...contabilidadInventoryKeys.root, 'kardex', itemId, window] as const,
  valued: (entity: string | undefined, params: InventoryValuedParams) =>
    [...contabilidadInventoryKeys.root, 'valued', entity, params] as const,
  format131: (periodId: string | undefined, itemId: string | undefined) =>
    [...contabilidadInventoryKeys.root, 'format-13-1', periodId, itemId] as const,
}

export function useContabilidadInventoryCatalog() {
  const repository = useService(inventoryRepositoryKey)
  return useQuery({
    queryKey: contabilidadInventoryKeys.catalog(),
    queryFn: () => repository.getCatalog(),
    staleTime: 5 * 60_000,
  })
}

export function useContabilidadInventoryItems(params: Ref<Record<string, string | undefined>>) {
  const repository = useService(inventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadInventoryKeys.items(activeLegalEntityIdRef.value, params.value)),
    queryFn: () => repository.listItems(params.value),
    enabled: computed(() => Boolean(activeLegalEntityIdRef.value)),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
}

export function useContabilidadCreateInventoryItem() {
  const repository = useService(inventoryRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateInventoryItemBody) => repository.createItem(body),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success('Ítem registrado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar el ítem', getApiErrorMessage(e)),
  })
}

export function useContabilidadUpdateInventoryItem() {
  const repository = useService(inventoryRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; body: UpdateInventoryItemBody }) => repository.updateItem(args.id, args.body),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success('Ítem actualizado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo actualizar el ítem', getApiErrorMessage(e)),
  })
}

export function useContabilidadInventoryMovements(
  params: Ref<Record<string, string | undefined>>,
  enabled: Ref<boolean> = ref(true),
) {
  const repository = useService(inventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadInventoryKeys.movements(activeLegalEntityIdRef.value, params.value)),
    queryFn: () => repository.listMovements(params.value),
    enabled: computed(() => enabled.value && Boolean(activeLegalEntityIdRef.value)),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
}

export function useContabilidadCreateInventoryMovement() {
  const repository = useService(inventoryRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateInventoryMovementBody) => repository.createMovement(body),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success('Movimiento registrado con su asiento')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar el movimiento', getApiErrorMessage(e)),
  })
}

export function useContabilidadAnnulInventoryMovement() {
  const repository = useService(inventoryRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; reason: string }) => repository.annulMovement(args.id, args.reason),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success('Movimiento anulado y asiento revertido')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo anular', getApiErrorMessage(e)),
  })
}

export function useContabilidadInventoryKardex(
  itemId: Ref<string | undefined>,
  window: Ref<InventoryKardexWindow>,
) {
  const repository = useService(inventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadInventoryKeys.kardex(itemId.value, window.value)),
    queryFn: () => repository.getKardex(itemId.value!, window.value),
    enabled: computed(() => Boolean(itemId.value)),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
}

export function useContabilidadInventoryValuedBalance(params: Ref<InventoryValuedParams>) {
  const repository = useService(inventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadInventoryKeys.valued(activeLegalEntityIdRef.value, params.value)),
    queryFn: () => repository.getValuedBalance(params.value),
    enabled: computed(() => Boolean(activeLegalEntityIdRef.value && params.value.periodId)),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
}

export function useContabilidadInventoryFormat131(
  periodId: Ref<string | undefined>,
  itemId: Ref<string | undefined>,
  enabled: Ref<boolean> = ref(true),
) {
  const repository = useService(inventoryRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadInventoryKeys.format131(periodId.value, itemId.value)),
    queryFn: () => repository.getFormat131(periodId.value!, itemId.value || undefined),
    enabled: computed(() => enabled.value && Boolean(periodId.value)),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
}

function parseFileName(disposition: unknown, fallback: string) {
  const match = typeof disposition === 'string' ? disposition.match(/filename="?([^";\n]+)"?/i) : null
  return match?.[1]?.trim() || fallback
}

/** Descarga de los Excel del backend (valorizado y formato 13.1) */
export function useContabilidadInventoryExport() {
  const repository = useService(inventoryRepositoryKey)
  const exporting = ref<string | null>(null)

  async function download(key: string, fallbackName: string, run: () => Promise<InventoryFileDownload>) {
    if (exporting.value) return
    exporting.value = key
    try {
      const res = await run()
      triggerBlobDownload(
        res.data,
        parseFileName(res.headers['content-disposition'] ?? res.headers['Content-Disposition'], fallbackName),
      )
      void markapAlert.toast.success('Excel generado')
    } catch (e) {
      void markapAlert.toast.error('No se pudo exportar', getApiErrorMessage(e))
    } finally {
      exporting.value = null
    }
  }

  return {
    exporting,
    exportValued: (params: InventoryValuedParams) =>
      download('valued', 'inventario-valorizado.xlsx', () => repository.exportValuedBalance(params)),
    exportFormat131: (periodId: string, itemId?: string) =>
      download('format131', 'formato-13-1.xlsx', () => repository.exportFormat131(periodId, itemId)),
  }
}
