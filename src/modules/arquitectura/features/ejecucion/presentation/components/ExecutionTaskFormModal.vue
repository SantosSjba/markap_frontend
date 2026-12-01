<script setup lang="ts">
import { computed, reactive, toRef, watch } from 'vue'
import * as yup from 'yup'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { useForm, toTypedSchema } from '@shared/presentation/components/forms/index'
import type { ArquitecturaExecutionTaskDto } from '../../domain/execution.types'
import { useCreateExecutionTask, useUpdateExecutionTask } from '../composables/useArquitecturaExecution'
import { KANBAN_LABELS, PHASE_LABELS } from '../labels'
/** ExecutionTaskFormModal — alta y edición de una tarea de obra. */

const props = defineProps<{ projectId: string; task?: ArquitecturaExecutionTaskDto | null; defaultStatus?: string }>()
const open = defineModel<boolean>('open', { required: true })

const FORM_ID = 'arquitectura-execution-task-form'
const phaseOptions = Object.entries(PHASE_LABELS).map(([value, label]) => ({ value, label }))
const statusOptions = Object.entries(KANBAN_LABELS).map(([value, label]) => ({ value, label }))

const schema = yup.object({
  phase: yup.string().required('Seleccione la fase'),
  title: yup.string().trim().required('El título es obligatorio').max(200, 'Máximo 200 caracteres'),
  description: yup.string().trim(),
  kanbanStatus: yup.string().required(),
  plannedStart: yup.string().trim(),
  plannedEnd: yup
    .string()
    .trim()
    .test('after-start', 'El fin no puede ser antes del inicio', function (end) {
      const start = this.parent.plannedStart as string | undefined
      return !start || !end || end >= start
    }),
  progressPct: yup.number().typeError('Ingrese un número').min(0, 'Mínimo 0').max(100, 'Máximo 100').required(),
})

const { defineComponentBinds, handleSubmit, resetForm } = useForm({ validationSchema: toTypedSchema(schema) })
/** `reactive` desenvuelve los Ref de `defineComponentBinds` al usarlos como `binds.campo` en la plantilla. */
const binds = reactive({
  phase: defineComponentBinds('phase'),
  title: defineComponentBinds('title'),
  description: defineComponentBinds('description'),
  kanbanStatus: defineComponentBinds('kanbanStatus'),
  plannedStart: defineComponentBinds('plannedStart'),
  plannedEnd: defineComponentBinds('plannedEnd'),
  progressPct: defineComponentBinds('progressPct'),
})

watch(open, (isOpen) => {
  if (!isOpen) return
  const t = props.task
  resetForm({
    values: {
      phase: t?.phase ?? 'DESIGN',
      title: t?.title ?? '',
      description: t?.description ?? '',
      kanbanStatus: t?.kanbanStatus ?? props.defaultStatus ?? 'BACKLOG',
      plannedStart: t?.plannedStart ?? '',
      plannedEnd: t?.plannedEnd ?? '',
      progressPct: t?.progressPct ?? 0,
    },
  })
})

const pid = toRef(props, 'projectId')
const createTask = useCreateExecutionTask(pid)
const updateTask = useUpdateExecutionTask(pid)
const saving = computed(() => createTask.isPending.value || updateTask.isPending.value)

const onSubmit = handleSubmit(async (v) => {
  const payload = {
    phase: v.phase,
    title: v.title,
    description: v.description || null,
    kanbanStatus: v.kanbanStatus,
    plannedStart: v.plannedStart || null,
    plannedEnd: v.plannedEnd || null,
    // Una tarea hecha queda al 100 %.
    progressPct: v.kanbanStatus === 'DONE' ? 100 : Number(v.progressPct),
  }
  if (props.task) await updateTask.mutateAsync({ taskId: props.task.id, payload })
  else await createTask.mutateAsync(payload)
  open.value = false
})
</script>

<template>
  <BaseModal v-model="open" :title="task ? 'Editar tarea' : 'Nueva tarea'" size="lg">
    <form :id="FORM_ID" class="grid grid-cols-1 gap-4 sm:grid-cols-2" @submit.prevent="onSubmit">
      <FormInput v-bind="binds.title" label="Tarea" placeholder="Ej. Vaciado de losa del segundo nivel" required class="sm:col-span-2" />
      <FormSelect v-bind="binds.phase" label="Fase" help="Etapa de la obra a la que pertenece la tarea: diseño, compras, construcción o acabados. Sirve para filtrar las tareas." :options="phaseOptions" required />
      <FormSelect v-bind="binds.kanbanStatus" label="Estado" help="Columna del tablero. Al marcarla «Hecho» el avance queda en 100 %. «Bloqueado» si algo impide seguir." :options="statusOptions" required />
      <FormInput v-bind="binds.plannedStart" type="date" label="Inicio planificado" help="Fecha prevista para empezar. Con las fechas, la tarea aparece como barra en el Gantt." />
      <FormInput v-bind="binds.plannedEnd" type="date" label="Fin planificado" help="Fecha prevista para terminar. Si pasa sin estar «Hecho», la tarea se cuenta como atrasada." />
      <FormInput v-bind="binds.progressPct" type="number" label="Avance (%)" help="Cuánto de la tarea ya está hecho, de 0 a 100. Ej.: 40. Se usa para sugerir el avance de la obra." />
      <FormTextarea v-bind="binds.description" label="Detalle" :rows="2" class="sm:col-span-2" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton variant="outline" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="FORM_ID" :loading="saving">Guardar</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
