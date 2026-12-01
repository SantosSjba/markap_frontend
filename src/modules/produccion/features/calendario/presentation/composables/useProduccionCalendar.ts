import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import { produccionCalendarRepositoryKey as repoKey } from '../../application/ports/calendar.port'
import type {
  ProduccionCalendarEventPayload,
  ProduccionCalendarRange,
} from '../../domain/calendar.types'

export const produccionCalendarKeys = {
  all: ['produccion-calendar', PRODUCCION_APP_SLUG] as const,
  feed: (r: ProduccionCalendarRange) => [...produccionCalendarKeys.all, 'feed', r] as const,
}

export function useProduccionCalendarFeed(range: Ref<ProduccionCalendarRange>) {
  const repo = useService(repoKey)
  return useQuery({
    queryKey: computed(() => produccionCalendarKeys.feed({ ...unref(range) })),
    queryFn: () => repo.getFeed({ ...unref(range) }),
  })
}

/** Lee un evento manual completo (el feed solo trae título y fecha). */
export function useProduccionCalendarEventLoader() {
  const repo = useService(repoKey)
  return (id: string) => repo.getEvent(id)
}

export function useProduccionCalendarMutations() {
  const repo = useService(repoKey)
  const qc = useQueryClient()
  const done = async () => {
    await invalidateModuleQueries(qc, 'produccion')
  }
  const fail = (title: string) => (err: unknown) =>
    void markapAlert.toast.error(title, getApiErrorMessage(err))

  const create = useMutation({
    mutationFn: (payload: ProduccionCalendarEventPayload) => repo.createEvent(payload),
    onSuccess: async () => {
      await done()
      void markapAlert.toast.success('Evento creado')
    },
    onError: fail('No se pudo crear el evento'),
  })
  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<ProduccionCalendarEventPayload> }) =>
      repo.updateEvent(id, payload),
    onSuccess: async () => {
      await done()
      void markapAlert.toast.success('Evento actualizado')
    },
    onError: fail('No se pudo actualizar el evento'),
  })
  const remove = useMutation({
    mutationFn: (id: string) => repo.deleteEvent(id),
    onSuccess: async () => {
      await done()
      void markapAlert.toast.success('Evento eliminado')
    },
    onError: fail('No se pudo eliminar el evento'),
  })
  return { create, update, remove }
}
