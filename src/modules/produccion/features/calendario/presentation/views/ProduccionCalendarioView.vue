<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import CalendarToolbar from '@shared/presentation/components/calendar/CalendarToolbar.vue'
import CalendarMonthView from '@shared/presentation/components/calendar/CalendarMonthView.vue'
import CalendarAgendaList from '@shared/presentation/components/calendar/CalendarAgendaList.vue'
import { CALENDAR_TONE_CLASSES } from '@shared/presentation/components/calendar/calendar-tones'
import type { CalendarEntry } from '@shared/presentation/components/calendar/calendar.types'
import { shiftAnchor, viewRange, weekDays, type CalendarViewMode } from '@shared/domain/calendar-grid'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatDate, toCalendarDateString } from '@shared/utils/formatters'
import type { ProduccionCalendarEvent, ProduccionCalendarSource } from '../../domain/calendar.types'
import { useProduccionCalendarEventLoader, useProduccionCalendarFeed } from '../composables/useProduccionCalendar'
import { CALENDAR_ORIGINS, linkTarget, toCalendarEntry } from '../calendar-entries'
import ProduccionEventoFormModal from '../components/ProduccionEventoFormModal.vue'
/**
 * Calendario de Producción: agenda manual + inicio y fin de OT, entregas, vigencia de
 * cotizaciones y cobros pendientes. Mes / semana / lista; estado en la URL (`?view=&date=`).
 * Clic en un evento derivado → su ficha; en uno manual → edición.
 */

const { canWrite } = useApplicationAccess('produccion')
const route = useRoute()
const router = useRouter()
const today = toCalendarDateString()

const qs = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : '')
const VIEWS: CalendarViewMode[] = ['month', 'week', 'list']
const view = ref<CalendarViewMode>(VIEWS.includes(qs('view') as CalendarViewMode) ? (qs('view') as CalendarViewMode) : 'month')
const anchor = ref(/^\d{4}-\d{2}-\d{2}$/.test(qs('date')) ? qs('date') : today)
const hiddenOrigins = ref<ProduccionCalendarSource[]>([])

watch([view, anchor], () => {
  void router.replace({
    query: {
      ...route.query,
      view: view.value === 'month' ? undefined : view.value,
      date: anchor.value === today ? undefined : anchor.value,
    },
  })
})

const range = computed(() => viewRange(view.value, anchor.value))
const { data: feed, isLoading, isError, error, refetch } = useProduccionCalendarFeed(range)

const visibleFeed = computed(() => (feed.value ?? []).filter((i) => !hiddenOrigins.value.includes(i.source)))
const itemIndex = computed(() => new Map(visibleFeed.value.map((i) => [i.id, i])))
const entries = computed(() =>
  visibleFeed.value.map(toCalendarEntry).sort((a, b) => a.start.localeCompare(b.start) || (a.time ?? '').localeCompare(b.time ?? '')),
)
function toggleOrigin(o: ProduccionCalendarSource) {
  hiddenOrigins.value = hiddenOrigins.value.includes(o) ? hiddenOrigins.value.filter((x) => x !== o) : [...hiddenOrigins.value, o]
}

const periodTitle = computed(() => {
  if (view.value === 'week') {
    const { from: first, to: last } = range.value
    return `${formatDate(first, { day: 'numeric', month: 'short', year: undefined })} – ${formatDate(last, { day: 'numeric', month: 'short' })}`
  }
  return formatDate(anchor.value, { month: 'long', year: 'numeric', day: undefined })
})

// ── Modal de evento manual ──
const formOpen = ref(false)
const formEvent = ref<ProduccionCalendarEvent | null>(null)
const formDate = ref<string>()
const loadEvent = useProduccionCalendarEventLoader()

function openCreate(date?: string) {
  formEvent.value = null
  formDate.value = date ?? (anchor.value === today || view.value === 'week' ? today : anchor.value)
  formOpen.value = true
}
async function openEntry(entry: CalendarEntry) {
  const item = itemIndex.value.get(entry.id)
  if (!item) return
  if (item.source === 'MANUAL') {
    if (!canWrite.value) {
      void markapAlert.toast.info(item.title, 'No tiene permiso para editar eventos.')
      return
    }
    try {
      formEvent.value = await loadEvent(item.id)
      formOpen.value = true
    } catch (e) {
      void markapAlert.toast.error('No se pudo abrir el evento', getApiErrorMessage(e))
    }
    return
  }
  const target = linkTarget(item)
  if (target) void router.push(target)
}
/** Clic en un día: en el mes pasa a la semana de ese día; con permiso abre el alta. */
function onSelectDay(date: string) {
  if (view.value === 'month') {
    anchor.value = date
    view.value = 'week'
  } else if (canWrite.value) {
    openCreate(date)
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Calendario" subtitle="Agenda del taller, trabajos, entregas, vigencias de cotización y cobros pendientes">
      <template #actions>
        <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" @click="openCreate()">Nuevo evento</BaseButton>
      </template>
    </PageHeader>

    <div class="space-y-4">
      <CalendarToolbar v-model:view="view" :title="periodTitle" @prev="anchor = shiftAnchor(view, anchor, -1)" @next="anchor = shiftAnchor(view, anchor, 1)" @today="anchor = today" />

      <div class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="o in CALENDAR_ORIGINS"
          :key="o.id"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-theme-xs font-medium transition-colors"
          :class="hiddenOrigins.includes(o.id) ? 'border-gray-200 text-gray-400 line-through dark:border-gray-800 dark:text-gray-600' : 'border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300'"
          :aria-pressed="!hiddenOrigins.includes(o.id)"
          @click="toggleOrigin(o.id)"
        >
          <span class="size-2 rounded-full" :class="hiddenOrigins.includes(o.id) ? 'bg-gray-300 dark:bg-gray-700' : CALENDAR_TONE_CLASSES[o.tone].dot" />{{ o.label }}
        </button>
        <HelpTooltip
          title="Qué se muestra"
          :items="[
            { term: 'Agenda', text: 'Los que usted crea con «Nuevo evento». Se editan o eliminan desde aquí.' },
            { term: 'Fechas automáticas', text: 'Inicio y fin de OT, entregas, vigencia de cotizaciones y cobros salen de cada documento. Para cambiarlas, edite el documento.' },
            { term: 'Filtros', text: 'Toque una etiqueta para ocultar o mostrar ese tipo.' },
          ]"
          label="Ayuda del calendario"
          width="w-80"
          align="start"
        />
      </div>

      <LoadingState v-if="isLoading" class="py-16" />
      <div v-else-if="isError" class="space-y-3 py-12 text-center text-sm">
        <p class="text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" icon="lucide:refresh-cw" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <CalendarMonthView v-else-if="view === 'month'" :anchor="anchor" :today="today" :entries="entries" @select-entry="openEntry" @select-day="onSelectDay" />
      <CalendarAgendaList
        v-else
        :entries="entries"
        :range="range"
        :today="today"
        :days="view === 'week' ? weekDays(anchor) : undefined"
        empty-text="Sin eventos en este período."
        @select-entry="openEntry"
        @select-day="onSelectDay"
      />
      <p v-if="view !== 'list' && !isLoading" class="flex items-center gap-1.5 text-theme-xs text-gray-400 dark:text-gray-500">
        <AppIcon icon="lucide:info" :size="14" />
        {{ view === 'month' ? 'Toca un día para ver su semana y un evento para abrir su ficha.' : canWrite ? 'Toca un día para agendar un evento o un evento para abrir su ficha.' : 'Toca un evento para abrir su ficha.' }}
      </p>
    </div>

    <ProduccionEventoFormModal v-if="canWrite" v-model:open="formOpen" :event="formEvent" :default-date="formDate" />
  </div>
</template>
