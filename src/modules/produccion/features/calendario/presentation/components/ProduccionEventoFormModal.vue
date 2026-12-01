<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useProduccionEntityOptions } from '../../../../presentation/composables/useProduccionEntityOptions'
import type { ProduccionCalendarEvent, ProduccionEventType } from '../../domain/calendar.types'
import { calendarDay } from '../calendar-entries'
import { EVENT_TYPE_CARDS } from '../labels'
import { useProduccionCalendarMutations } from '../composables/useProduccionCalendar'
/**
 * ProduccionEventoFormModal — crea o edita un evento manual de la agenda del taller.
 * `event` = edición (con opción de eliminar); sin él se crea en `defaultDate`. Los eventos de
 * todo el día se envían como fecha (YYYY-MM-DD); los demás, como instante con hora de Lima.
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ event?: ProduccionCalendarEvent | null; defaultDate?: string }>()

const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false })
/** Hora civil de Lima (UTC−5, sin horario de verano) → instante ISO. */
const limaInstant = (date: string, time: string) => new Date(`${date}T${time}:00-05:00`).toISOString()

const form = reactive({
  eventType: 'MEETING' as ProduccionEventType,
  title: '',
  allDay: false,
  date: '',
  startTime: '09:00',
  endDate: '',
  endTime: '10:00',
  location: '',
  description: '',
  orderId: '',
  workOrderId: '',
})
const submitted = ref(false)
const { create, update, remove } = useProduccionCalendarMutations()
const saving = computed(() => create.isPending.value || update.isPending.value)

const { options: orderItems } = useProduccionEntityOptions(ref('order'), undefined, open)
const { options: workOrderItems } = useProduccionEntityOptions(ref('workOrder'), undefined, open)
const orderOptions = computed(() => [{ value: '', label: 'Sin pedido' }, ...orderItems.value])
const workOrderOptions = computed(() => [{ value: '', label: 'Sin orden de trabajo' }, ...workOrderItems.value])

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    submitted.value = false
    const e = props.event
    if (e) {
      Object.assign(form, {
        eventType: e.eventType,
        title: e.title,
        allDay: e.allDay,
        date: calendarDay(e.startsAt),
        startTime: e.allDay ? '' : timeFmt.format(new Date(e.startsAt)),
        endDate: e.endsAt && calendarDay(e.endsAt) !== calendarDay(e.startsAt) ? calendarDay(e.endsAt) : '',
        endTime: e.endsAt && !e.allDay ? timeFmt.format(new Date(e.endsAt)) : '',
        location: e.location ?? '',
        description: e.description ?? '',
        orderId: e.orderId ?? '',
        workOrderId: e.workOrderId ?? '',
      })
    } else {
      Object.assign(form, {
        eventType: 'MEETING',
        title: '',
        allDay: false,
        date: props.defaultDate ?? toCalendarDateString(),
        startTime: '09:00',
        endDate: '',
        endTime: '10:00',
        location: '',
        description: '',
        orderId: '',
        workOrderId: '',
      })
    }
  },
  { immediate: true },
)

const payload = computed(() => {
  const endDay = form.endDate.trim() || form.date
  const startsAt = form.allDay ? form.date : limaInstant(form.date, form.startTime)
  let endsAt: string | null = null
  if (form.allDay) endsAt = form.endDate.trim() ? form.endDate.trim() : null
  else if (form.endTime.trim()) endsAt = limaInstant(endDay, form.endTime.trim())
  return {
    eventType: form.eventType,
    title: form.title.trim(),
    description: form.description.trim() || null,
    location: form.location.trim() || null,
    startsAt,
    endsAt,
    allDay: form.allDay,
    orderId: form.orderId || null,
    workOrderId: form.workOrderId || null,
  }
})

const errors = computed(() => {
  const endBeforeStart =
    !!form.date && !!form.endDate && form.endDate < form.date
      ? 'La fecha de fin no puede ser anterior al inicio'
      : !form.allDay && !!form.endDate && !form.endTime.trim()
        ? 'Indique la hora de fin (o marque «Todo el día»)'
        : !form.allDay && !form.endDate && form.endTime && form.startTime && form.endTime < form.startTime
        ? 'La hora de fin no puede ser anterior al inicio'
        : ''
  return {
    title: form.title.trim() ? '' : 'El título es obligatorio',
    date: form.date ? '' : 'Indique la fecha',
    startTime: form.allDay || form.startTime ? '' : 'Indique la hora',
    end: endBeforeStart,
  }
})
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  try {
    if (props.event) await update.mutateAsync({ id: props.event.id, payload: payload.value })
    else await create.mutateAsync(payload.value)
    open.value = false
  } catch {
    void 0
  }
}

async function onDelete() {
  if (!props.event) return
  const ok = await markapAlert.confirmDanger({
    title: 'Eliminar evento',
    text: `«${props.event.title}» se eliminará de la agenda.`,
    confirmText: 'Eliminar',
  })
  if (!ok) return
  try {
    await remove.mutateAsync(props.event.id)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="event ? 'Editar evento' : 'Nuevo evento'" size="lg" persistent>
    <form id="produccion-evento-form" class="space-y-5" novalidate @submit.prevent="submit">
      <OptionCardGroup v-model="form.eventType" label="Tipo de evento" :columns="3" :options="EVENT_TYPE_CARDS" help="Qué clase de cita es (ej. toma de medidas). Las fechas de OT, entregas y cobros aparecen solas; aquí se agendan citas propias." />
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormInput v-model="form.title" label="Título" required class="md:col-span-2" :error="err('title')" />
        <div class="flex items-center md:col-span-2">
          <FormCheckbox v-model="form.allDay" label="Todo el día" help="Márquelo si no tiene hora fija (ej. una instalación que ocupa la jornada). Se ocultan las horas." />
        </div>
        <FormInput v-model="form.date" type="date" label="Fecha" required :error="err('date')" />
        <FormInput v-if="!form.allDay" v-model="form.startTime" type="time" label="Hora de inicio" required :error="err('startTime')" />
        <FormInput v-model="form.endDate" type="date" label="Fecha de fin (si dura varios días)" :error="err('end')" help="Déjela vacía si el evento empieza y termina el mismo día." />
        <FormInput v-if="!form.allDay" v-model="form.endTime" type="time" label="Hora de fin" :error="form.endDate ? err('end') : ''" />
        <FormCombobox v-model="form.orderId" label="Pedido" :options="orderOptions" placeholder="Sin pedido" help="Opcional. Vincule el evento al pedido del cliente para tenerlo a mano (ej. toma de medidas del pedido)." />
        <FormCombobox v-model="form.workOrderId" label="Orden de trabajo" :options="workOrderOptions" placeholder="Sin orden de trabajo" help="Opcional. Vincule el evento a la OT del taller que corresponde (ej. instalación de esa OT)." />
        <FormInput v-model="form.location" label="Ubicación" placeholder="Taller, obra, domicilio del cliente…" class="md:col-span-2" />
        <FormTextarea v-model="form.description" label="Detalle" :rows="2" class="md:col-span-2" />
      </div>
    </form>
    <template #footer>
      <div class="flex items-center justify-between gap-2">
        <BaseButton v-if="event" variant="outline" icon="lucide:trash-2" :loading="remove.isPending.value" @click="onDelete">Eliminar</BaseButton>
        <span v-else class="max-sm:hidden" />
        <div class="flex gap-2">
          <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
          <BaseButton variant="primary" type="submit" form="produccion-evento-form" :loading="saving">Guardar</BaseButton>
        </div>
      </div>
    </template>
  </BaseModal>
</template>
