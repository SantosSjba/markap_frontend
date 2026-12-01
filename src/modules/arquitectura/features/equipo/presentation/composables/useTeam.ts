import { arquitecturaTeamRepositoryKey } from '../../application/ports/team.port'
import { useService } from '@shared/presentation/di/services'
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { invalidateQuerySubtree } from '@shared/utils/invalidateQuerySubtree'
import { ARQUITECTURA_APP_SLUG } from '../../../../config/app.constants'
import type {
  ListTeamParams,
  TeamMemberFormPayload,
  UpdateTeamMemberPayload,
} from '../../domain/team.types'

/** Raíz compartida con los demás selectores de agentes de Arquitectura (cronograma, proyectos). */
export const arquitecturaTeamKeys = {
  root: ['agents', ARQUITECTURA_APP_SLUG] as const,
  list: (params: ListTeamParams) => [...arquitecturaTeamKeys.root, 'team', 'list', params] as const,
  active: () => [...arquitecturaTeamKeys.root, 'team', 'active'] as const,
  all: () => [...arquitecturaTeamKeys.root, 'team', 'all'] as const,
  detail: (id: string) => [...arquitecturaTeamKeys.root, 'team', 'detail', id] as const,
}

export function useArquitecturaTeamList(params: Ref<ListTeamParams>) {
  const repository = useService(arquitecturaTeamRepositoryKey)
  return useQuery({
    queryKey: computed(() => arquitecturaTeamKeys.list(unref(params))),
    queryFn: () => repository.list(unref(params)),
  })
}

/** Todos los integrantes activos (para los selectores de responsables del proyecto). */
export function useArquitecturaActiveTeam() {
  const repository = useService(arquitecturaTeamRepositoryKey)
  return useQuery({
    queryKey: arquitecturaTeamKeys.active(),
    queryFn: () => fetchAllPages((page, limit) => repository.list({ page, limit, isActive: true })),
  })
}

/** Todo el equipo (activos e inactivos) para los indicadores del listado. */
export function useArquitecturaAllTeam() {
  const repository = useService(arquitecturaTeamRepositoryKey)
  return useQuery({
    queryKey: arquitecturaTeamKeys.all(),
    queryFn: () => fetchAllPages((page, limit) => repository.list({ page, limit })),
  })
}

export function useArquitecturaTeamMember(id: Ref<string>) {
  const repository = useService(arquitecturaTeamRepositoryKey)
  return useQuery({
    queryKey: computed(() => arquitecturaTeamKeys.detail(unref(id))),
    queryFn: () => repository.getById(unref(id)),
    enabled: computed(() => !!unref(id)),
  })
}

export function useCreateArquitecturaTeamMember() {
  const repository = useService(arquitecturaTeamRepositoryKey)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: TeamMemberFormPayload) => repository.create(payload),
    onSuccess: () => {
      invalidateQuerySubtree(queryClient, arquitecturaTeamKeys.root)
      void markapAlert.toast.success('Integrante registrado', 'Ya puede asignarse como responsable de proyectos.')
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo registrar el integrante', getApiErrorMessage(err))
    },
  })
}

export function useUpdateArquitecturaTeamMember() {
  const repository = useService(arquitecturaTeamRepositoryKey)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTeamMemberPayload }) => repository.update(id, data),
    onSuccess: (_, { data }) => {
      invalidateQuerySubtree(queryClient, arquitecturaTeamKeys.root)
      const onlyStatus = Object.keys(data).length === 1 && data.isActive !== undefined
      if (onlyStatus && data.isActive === false) {
        void markapAlert.toast.success('Integrante desactivado', 'Ya no se ofrecerá al asignar responsables.')
      } else if (onlyStatus) {
        void markapAlert.toast.success('Integrante reactivado', 'Vuelve a estar disponible en los proyectos.')
      } else {
        void markapAlert.toast.success('Cambios guardados', 'Los datos del integrante se actualizaron.')
      }
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudieron guardar los cambios', getApiErrorMessage(err))
    },
  })
}

export function useDeleteArquitecturaTeamMember() {
  const repository = useService(arquitecturaTeamRepositoryKey)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => repository.delete(id),
    onSuccess: () => {
      invalidateQuerySubtree(queryClient, arquitecturaTeamKeys.root)
      void markapAlert.toast.success(
        'Integrante eliminado',
        'Deja de mostrarse en el equipo; los proyectos donde figura lo conservan.',
      )
    },
    onError: (err) => {
      void markapAlert.toast.error('No se pudo eliminar el integrante', getApiErrorMessage(err))
    },
  })
}
