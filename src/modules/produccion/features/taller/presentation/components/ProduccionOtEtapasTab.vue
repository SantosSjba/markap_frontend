<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { formatDateTime } from '../labels'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import { clampPercent, isWorkOrderOpen, pendingStagesCount } from '../../domain/work-order-rules'
import type {
  ProduccionWorkOrderDetail,
  ProduccionWorkOrderStage,
  ProduccionWorkOrderStageStatus,
} from '../../domain/work-orders.types'
import { STAGE_STATUS_LABELS } from '../labels'
/**
 * Pestaña Etapas: stepper con estado, responsable, inicio/fin y notas de cada etapa.
 * Iniciar / completar solo con la OT en proceso (completar arranca la siguiente);
 * responsable y notas se editan mientras la OT esté abierta.
 */

const props = defineProps<{ workOrder: ProduccionWorkOrderDetail; canWrite: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { updateStage } = useWorkOrderMutations()

const wo = computed(() => props.workOrder)
const stages = computed(() => [...wo.value.stages].sort((a, b) => a.sortOrder - b.sortOrder))
const inProgress = computed(() => wo.value.status === 'IN_PROGRESS')
const open = computed(() => isWorkOrderOpen(wo.value.status))
const pending = computed(() => pendingStagesCount(wo.value.stages))
const busy = ref<string | null>(null)

const tone = (s: ProduccionWorkOrderStageStatus) => (s === 'DONE' ? 'success' : s === 'IN_PROGRESS' ? 'info' : 'neutral')
const dotClass = (s: ProduccionWorkOrderStageStatus) =>
  s === 'DONE'
    ? 'bg-success-500 text-white'
    : s === 'IN_PROGRESS'
      ? 'bg-brand-500 text-white'
      : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'

async function patch(stage: ProduccionWorkOrderStage, payload: Parameters<typeof updateStage.mutateAsync>[0]['payload']) {
  busy.value = stage.id
  try {
    await updateStage.mutateAsync({ id: wo.value.id, stageId: stage.id, payload })
  } catch {
    void 0
  } finally {
    busy.value = null
  }
}
const startStage = (s: ProduccionWorkOrderStage) => patch(s, { status: 'IN_PROGRESS' })
const completeStage = (s: ProduccionWorkOrderStage) => patch(s, { markDone: true })

// Edición (responsable, notas, estado)
const editOpen = ref(false)
const editing = ref<ProduccionWorkOrderStage | null>(null)
const form = reactive({ assignee: '', notes: '', status: 'PENDING' as ProduccionWorkOrderStageStatus })
// Completar solo con la acción «Completar» (arranca la siguiente etapa); aquí se puede iniciar o reabrir.
// «Completada» aparece solo como valor actual (deshabilitado) de una etapa ya hecha.
const statusOptions = computed(() => [
  { value: 'PENDING', label: STAGE_STATUS_LABELS.PENDING! },
  { value: 'IN_PROGRESS', label: STAGE_STATUS_LABELS.IN_PROGRESS! },
  ...(editing.value?.status === 'DONE' ? [{ value: 'DONE', label: STAGE_STATUS_LABELS.DONE!, disabled: true }] : []),
])
function openEdit(s: ProduccionWorkOrderStage) {
  editing.value = s
  form.assignee = s.assignee ?? ''
  form.notes = s.notes ?? ''
  form.status = s.status
  editOpen.value = true
}
async function saveEdit() {
  const s = editing.value
  if (!s) return
  const payload: Parameters<typeof updateStage.mutateAsync>[0]['payload'] = {
    assignee: form.assignee.trim() || null,
    notes: form.notes.trim() || null,
  }
  if (form.status !== s.status) payload.status = form.status
  await patch(s, payload)
  editOpen.value = false
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <p class="flex flex-wrap items-center gap-x-1 text-sm text-gray-600 dark:text-gray-400">
        <span>Avance <strong class="tabular-nums">{{ clampPercent(wo.progressPercent).toFixed(0) }} %</strong></span>
        <span>· {{ stages.length - pending }} de {{ stages.length }} etapas completadas</span>
        <HelpTooltip
          :size="14"
          width="w-72"
          text="Las etapas son los pasos del taller (corte, ensamble, acabados…). El avance es el % de etapas completadas. Para cerrar la OT, todas deben estar completas."
        />
      </p>
      <BaseButton
        v-if="canWrite && inProgress && stages.length && pending === 0"
        variant="primary"
        size="sm"
        icon="lucide:flag"
        class="w-full sm:ml-auto sm:w-auto"
        @click="emit('close')"
      >
        Cerrar OT
      </BaseButton>
    </div>
    <p v-if="wo.status === 'PENDING'" class="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600 dark:bg-white/3 dark:text-gray-400">
      Inicie la OT para arrancar la primera etapa.
    </p>

    <BaseCard v-if="!stages.length" class="block py-10 text-center text-sm text-gray-500">
      Esta OT no tiene etapas. Configúrelas en Configuración › Etapas de producción.
    </BaseCard>

    <ol v-else class="space-y-3">
      <li v-for="(s, i) in stages" :key="s.id" class="relative flex gap-4">
        <div class="flex flex-col items-center">
          <span class="flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold" :class="dotClass(s.status)">
            <AppIcon v-if="s.status === 'DONE'" icon="lucide:check" :size="16" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          <span v-if="i < stages.length - 1" class="mt-1 w-px flex-1 bg-gray-200 dark:bg-gray-800" aria-hidden="true" />
        </div>
        <div
          class="mb-1 flex-1 rounded-2xl border bg-white p-4 dark:bg-white/3"
          :class="s.status === 'IN_PROGRESS' ? 'border-brand-300 dark:border-brand-500/40' : 'border-gray-200 dark:border-gray-800'"
        >
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">{{ s.label }}</h3>
            <Badge :variant="tone(s.status)">{{ STAGE_STATUS_LABELS[s.status] }}</Badge>
            <div v-if="canWrite" class="flex w-full flex-wrap gap-2 empty:hidden sm:ml-auto sm:w-auto">
              <BaseButton
                v-if="inProgress && s.status === 'PENDING'"
                variant="outline"
                size="sm"
                icon="lucide:play"
                class="flex-1 sm:flex-none"
                :loading="busy === s.id"
                @click="startStage(s)"
              >
                Iniciar
              </BaseButton>
              <BaseButton
                v-if="inProgress && s.status !== 'DONE'"
                variant="primary"
                size="sm"
                icon="lucide:check"
                class="flex-1 sm:flex-none"
                :loading="busy === s.id"
                @click="completeStage(s)"
              >
                Completar
              </BaseButton>
              <BaseButton v-if="open" variant="ghost" size="sm" icon="lucide:pencil" class="flex-1 sm:flex-none" @click="openEdit(s)">Editar</BaseButton>
            </div>
          </div>
          <dl class="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            <div><dt class="text-xs text-gray-500">Responsable</dt><dd class="text-gray-800 dark:text-white/90">{{ s.assignee || '—' }}</dd></div>
            <div><dt class="text-xs text-gray-500">Inicio</dt><dd class="text-gray-800 dark:text-white/90">{{ formatDateTime(s.startedAt) }}</dd></div>
            <div><dt class="text-xs text-gray-500">Fin</dt><dd class="text-gray-800 dark:text-white/90">{{ formatDateTime(s.completedAt) }}</dd></div>
          </dl>
          <p v-if="s.notes" class="mt-2 text-sm text-gray-600 dark:text-gray-400">{{ s.notes }}</p>
        </div>
      </li>
    </ol>

    <BaseModal v-model="editOpen" :title="editing ? `Etapa ${editing.label}` : 'Etapa'" size="md" persistent>
      <form id="produccion-ot-etapa-form" class="space-y-4" novalidate @submit.prevent="saveEdit">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput v-model="form.assignee" label="Responsable" placeholder="Nombre del maestro" help="Quién está a cargo de esta etapa. Es solo informativo." />
          <FormSelect
            :model-value="form.status"
            label="Estado"
            help="Inicio y fin se anotan solos: inicio al pasar a En curso, fin al pulsar «Completar». Volver a Pendiente borra esas fechas."
            :options="statusOptions"
            :disabled="!inProgress"
            @update:model-value="form.status = (($event as string | null) ?? form.status) as ProduccionWorkOrderStageStatus"
          />
        </div>
        <FormTextarea v-model="form.notes" label="Notas" :rows="3" />
        <p v-if="!inProgress" class="text-xs text-gray-500 dark:text-gray-400">
          El estado solo se cambia con la OT en proceso.
        </p>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="editOpen = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="produccion-ot-etapa-form" variant="primary" icon="lucide:save" :loading="updateStage.isPending.value">Guardar</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
