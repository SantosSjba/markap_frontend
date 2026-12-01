import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import { useProduccionConfigBootstrap } from '../../../configuracion/presentation/composables/useProduccionConfig'
import { produccionDocumentsRepositoryKey as repoKey } from '../../application/ports/documents.port'
import type {
  ListProduccionDocumentsParams,
  UpdateProduccionDocumentPayload,
  UploadProduccionDocumentPayload,
} from '../../domain/document.types'

export const produccionDocumentKeys = {
  all: ['produccion-documents', PRODUCCION_APP_SLUG] as const,
  list: (p: ListProduccionDocumentsParams) => [...produccionDocumentKeys.all, 'list', p] as const,
}

export function useProduccionDocumentsList(
  params: Ref<ListProduccionDocumentsParams>,
  enabled: Ref<boolean> = ref(true),
) {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: computed(() => produccionDocumentKeys.list(params.value)),
    queryFn: () => repo.list(params.value),
    enabled,
  })
}

/** Tipos de documento activos de la configuración (el código es el `docType` del backend). */
export function useProduccionDocumentTypeOptions() {
  const { data, isLoading } = useProduccionConfigBootstrap()
  const options = computed(() =>
    (data.value?.documentTypes ?? [])
      .filter((t) => t.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((t) => ({ value: t.code, label: t.label })),
  )
  const labelOf = (code: string) =>
    (data.value?.documentTypes ?? []).find((t) => t.code === code)?.label ?? code
  return { options, labelOf, isLoading }
}

export function useProduccionDocumentMutations() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  const done = () => invalidateModuleQueries(qc, 'produccion')
  const fail = (title: string) => (err: unknown) =>
    void markapAlert.toast.error(title, getApiErrorMessage(err))

  const upload = useMutation({
    mutationFn: (payload: UploadProduccionDocumentPayload) => repo.upload(payload),
    onSuccess: done,
    onError: fail('No se pudo subir el documento'),
  })
  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateProduccionDocumentPayload }) =>
      repo.update(id, payload),
    onSuccess: async () => {
      await done()
      void markapAlert.toast.success('Documento actualizado')
    },
    onError: fail('No se pudo actualizar el documento'),
  })
  const remove = useMutation({
    mutationFn: (id: string) => repo.delete(id),
    onSuccess: async () => {
      await done()
      void markapAlert.toast.success('Documento eliminado')
    },
    onError: fail('No se pudo eliminar el documento'),
  })
  return { upload, update, remove }
}
