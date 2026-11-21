import { arquitecturaExecutionRepositoryKey as repoKey } from '../../application/ports/execution.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { ARQUITECTURA_APP_SLUG } from '../../../../config/app.constants'
import type {
  CreateExecutionEvidencePayload,
  CreateExecutionIncidentPayload,
  CreateExecutionMilestonePayload,
  CreateExecutionTaskPayload,
  UpdateExecutionIncidentPayload,
  UpdateExecutionMilestonePayload,
  UpdateExecutionTaskPayload,
  UploadExecutionEvidencePayload,
} from '../../domain/execution.types'
export const arquitecturaExecutionKeys = {
  all: ['arquitectura-execution', ARQUITECTURA_APP_SLUG] as const,
  overview: (projectId: string) => [...arquitecturaExecutionKeys.all, 'overview', projectId] as const,
}

export function useArquitecturaExecutionOverview(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const pid = () => unref(projectId)
  return useQuery({
    queryKey: computed(() => arquitecturaExecutionKeys.overview(pid())),
    queryFn: () => repo.getOverview(pid()),
    enabled: computed(() => !!pid()),
  })
}

export function usePatchExecutionProgress(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (progressPct: number) => repo.patchProgress(unref(projectId), progressPct),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Avance actualizado')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo guardar el avance', getApiErrorMessage(err)),
  })
}

export function useCreateExecutionTask(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExecutionTaskPayload) => repo.createTask(unref(projectId), payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Tarea creada')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo crear la tarea', getApiErrorMessage(err)),
  })
}

export function useUpdateExecutionTask(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, payload }: { taskId: string; payload: UpdateExecutionTaskPayload }) =>
      repo.updateTask(unref(projectId), taskId, payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Tarea actualizada')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(err)),
  })
}

export function useDeleteExecutionTask(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (taskId: string) => repo.deleteTask(unref(projectId), taskId),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Tarea eliminada')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err)),
  })
}

export function useCreateExecutionEvidence(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExecutionEvidencePayload) =>
      repo.createEvidence(unref(projectId), payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Evidencia registrada')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo registrar', getApiErrorMessage(err)),
  })
}

export function useUploadExecutionEvidence(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: UploadExecutionEvidencePayload) =>
      repo.uploadEvidence(unref(projectId), payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: arquitecturaExecutionKeys.overview(unref(projectId)) })
      void markapAlert.toast.success('Evidencia subida')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo subir la evidencia', getApiErrorMessage(err)),
  })
}

export function useOpenExecutionEvidenceFile() {
  const repo = useService(repoKey)
  return async function openExecutionEvidenceFile(row: {
    archivoId: string | null
    downloadUrl?: string | null
    fileUrl: string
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

export function useDeleteExecutionEvidence(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (evidenceId: string) => repo.deleteEvidence(unref(projectId), evidenceId),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Evidencia eliminada')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err)),
  })
}

export function useCreateExecutionIncident(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExecutionIncidentPayload) =>
      repo.createIncident(unref(projectId), payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Incidencia registrada')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo registrar', getApiErrorMessage(err)),
  })
}

export function useUpdateExecutionIncident(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      incidentId,
      payload,
    }: {
      incidentId: string
      payload: UpdateExecutionIncidentPayload
    }) => repo.updateIncident(unref(projectId), incidentId, payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Incidencia actualizada')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(err)),
  })
}


export function useDeleteExecutionActualCost(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (costId: string) => repo.deleteActualCost(unref(projectId), costId),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Costo eliminado')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err)),
  })
}

export function useCreateExecutionMilestone(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExecutionMilestonePayload) =>
      repo.createMilestone(unref(projectId), payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Hito creado')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo crear el hito', getApiErrorMessage(err)),
  })
}

export function useUpdateExecutionMilestone(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      milestoneId,
      payload,
    }: {
      milestoneId: string
      payload: UpdateExecutionMilestonePayload
    }) => repo.updateMilestone(unref(projectId), milestoneId, payload),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Hito actualizado')
    },
    onError: (err) =>
      void markapAlert.toast.error('No se pudo actualizar el hito', getApiErrorMessage(err)),
  })
}

export function useDeleteExecutionMilestone(projectId: Ref<string> | string) {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (milestoneId: string) => repo.deleteMilestone(unref(projectId), milestoneId),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'arquitectura')
      void markapAlert.toast.success('Hito eliminado')
    },
    onError: (err) => void markapAlert.toast.error('No se pudo eliminar', getApiErrorMessage(err)),
  })
}
