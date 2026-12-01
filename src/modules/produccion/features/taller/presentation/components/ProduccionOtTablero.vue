<script setup lang="ts">
import { computed } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import { BOARD_DONE_DAYS, buildTableroColumns, clampPercent, nextStageLabel, type TableroColumn } from '../../domain/work-order-rules'
import type { ProduccionWorkOrderListItem } from '../../domain/work-orders.types'
import { formatDate, priorityClass, WO_KIND_LABELS, WO_PRIORITY_LABELS } from '../labels'
/**
 * ProduccionOtTablero — vista tablero del listado de OT: Pendientes · etapas configuradas · Terminadas.
 * Cada tarjeta mueve la OT con botones (iniciar, completar la etapa actual, cerrar en la ficha); sin arrastrar.
 */

const props = defineProps<{
  rows: ProduccionWorkOrderListItem[]
  stages: { stageKey: string; label: string }[]
  loading?: boolean
  canWrite?: boolean
  /** Id de la OT con una acción en curso (deshabilita sus botones). */
  busyId?: string | null
  /** `YYYY-MM-DD`: Terminadas solo desde esa fecha. */
  doneSince?: string | null
}>()
const emit = defineEmits<{ open: [id: string]; start: [id: string]; advance: [id: string] }>()

const columns = computed(() => buildTableroColumns(props.stages, props.rows, props.doneSince))

const headerTone = (c: TableroColumn) =>
  c.kind === 'pending' ? 'bg-gray-400' : c.kind === 'done' ? 'bg-success-500' : 'bg-blue-light-500'

function advanceLabel(r: ProduccionWorkOrderListItem) {
  const next = nextStageLabel(props.stages, r.currentStageKey)
  return next ? `Pasar a ${next}` : 'Completar etapa'
}
</script>

<template>
  <LoadingState v-if="loading && !rows.length" class="py-16" />
  <div v-else class="-mx-1 overflow-x-auto pb-2">
    <div class="flex min-w-max gap-4 px-1">
      <section
        v-for="col in columns"
        :key="col.key"
        class="flex w-72 shrink-0 flex-col rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/3"
      >
        <header class="flex items-center gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
          <span class="size-2 rounded-full" :class="headerTone(col)" aria-hidden="true" />
          <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">{{ col.label }}</h3>
          <span class="ml-auto rounded-full bg-white px-2 py-0.5 text-xs tabular-nums text-gray-600 dark:bg-gray-800 dark:text-gray-300">
            {{ col.items.length }}
          </span>
        </header>
        <div class="flex max-h-[65vh] flex-col gap-3 overflow-y-auto p-3">
          <p v-if="col.kind === 'done' && doneSince" class="text-center text-xs text-gray-400">Últimos {{ BOARD_DONE_DAYS }} días</p>
          <p v-if="!col.items.length" class="py-6 text-center text-xs text-gray-400">Sin OT</p>
          <article
            v-for="r in col.items"
            :key="r.id"
            class="space-y-2 rounded-xl border border-gray-200 bg-white p-3 shadow-theme-xs dark:border-gray-800 dark:bg-gray-900"
          >
            <div class="flex items-start justify-between gap-2">
              <button type="button" class="text-left" @click="emit('open', r.id)">
                <span class="block text-sm font-medium text-gray-800 hover:text-brand-500 dark:text-white/90">{{ r.code }}</span>
                <span class="block text-xs text-gray-500 dark:text-gray-400">
                  {{ r.kind === 'STOCK' ? 'Stock' : (r.clientName ?? WO_KIND_LABELS[r.kind]) }}
                </span>
              </button>
              <span class="text-xs" :class="priorityClass(r.priority)">{{ WO_PRIORITY_LABELS[r.priority] }}</span>
            </div>
            <p class="line-clamp-2 text-xs text-gray-600 dark:text-gray-400">{{ r.furnitureSummary }}</p>
            <div class="flex items-center gap-2">
              <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                <div class="h-full rounded-full bg-brand-500" :style="{ width: `${clampPercent(r.progressPercent)}%` }" />
              </div>
              <span class="text-xs tabular-nums text-gray-500">{{ clampPercent(r.progressPercent).toFixed(0) }} %</span>
            </div>
            <div class="flex items-center gap-1 text-xs" :class="r.isOverdue ? 'font-medium text-error-600 dark:text-error-500' : 'text-gray-500'">
              <AppIcon icon="lucide:calendar-clock" :size="14" />
              {{ formatDate(r.dueAt) }}<span v-if="r.isOverdue"> · Atrasada</span>
            </div>
            <div v-if="canWrite && col.kind !== 'done'" class="pt-1">
              <BaseButton
                v-if="col.kind === 'pending'"
                variant="outline"
                size="sm"
                block
                icon="lucide:play"
                :loading="busyId === r.id"
                @click="emit('start', r.id)"
              >
                Iniciar
              </BaseButton>
              <BaseButton
                v-else-if="clampPercent(r.progressPercent) < 100"
                variant="outline"
                size="sm"
                block
                icon="lucide:arrow-right"
                :loading="busyId === r.id"
                @click="emit('advance', r.id)"
              >
                {{ advanceLabel(r) }}
              </BaseButton>
              <BaseButton v-else variant="primary" size="sm" block icon="lucide:flag" @click="emit('open', r.id)">
                Cerrar en la ficha
              </BaseButton>
            </div>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>
