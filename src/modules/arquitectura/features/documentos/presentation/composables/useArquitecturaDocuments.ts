import { arquitecturaDocumentsRepositoryKey as repoKey } from '../../application/ports/documents.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { ARQUITECTURA_APP_SLUG } from '../../../../config/app.constants'
import type {
  CreateArquitecturaDocumentPayload,
  ListArquitecturaDocumentsParams,
  UpdateArquitecturaDocumentPayload,
  UploadArquitecturaDocumentPayload,
} from '../../domain/document.types'
export const arquitecturaDocumentKeys = {
  all: ['arquitectura-documents', ARQUITECTURA_APP_SLUG] as const,
  list: (p: ListArquitecturaDocumentsParams) => [...arquitecturaDocumentKeys.all, 'list', p] as const,
  stats: (projectId?: string) => [...arquitecturaDocumentKeys.all, 'stats', projectId ?? 'all'] as const,
}

export function useArquitecturaDocumentsList(params: Ref<ListArquitecturaDocumentsParams>) {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: computed(() => arquitecturaDocumentKeys.list(params.value)),
    queryFn: () => repo.list(params.value),
  })
}

/** Cantidad por tipo (pestañas), de todo el módulo o de un proyecto */
export function useArquitecturaDocumentStats(projectId: Ref<string | undefined>) {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: computed(() => arquitecturaDocumentKeys.stats(projectId.value)),
    queryFn: () => repo.stats(projectId.value),
  })
}

export function useCreateArquitecturaDocument() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateArquitecturaDocumentPayload) => repo.create(payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Documento registrado')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo registrar el documento', getApiErrorMessage(err))
    },
  })
}

export function useUploadArquitecturaDocument() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: UploadArquitecturaDocumentPayload) => repo.upload(payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Documento subido')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo subir el documento', getApiErrorMessage(err))
    },
  })
}

export function useUpdateArquitecturaDocument() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateArquitecturaDocumentPayload }) =>
      repo.update(id, payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Documento actualizado')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(err))
    },
  })
}

export function useDeleteArquitecturaDocument() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => repo.delete(id),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Documento eliminado')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err))
    },
  })
}

export function useOpenArquitecturaDocumentFile() {
  const repo = useService(repoKey)
  return async function openArquitecturaDocumentFile(row: {
    archivoId: string | null
    downloadUrl?: string | null
    fileUrl: string | null
  }) {
    try {
      if (row.archivoId) {
        const url = await repo.getDownloadUrl(row.archivoId)
        window.open(url, '_blank', 'noopener,noreferrer')
        return
      }
      const url = row.downloadUrl || row.fileUrl
      if (url && /^https?:\/\//i.test(url)) {
        window.open(url, '_blank', 'noopener,noreferrer')
        return
      }
      void markapAlert.toast.error('No hay archivo disponible')
    } catch {
      void markapAlert.toast.error('No se pudo abrir el archivo')
    }
  }
}
