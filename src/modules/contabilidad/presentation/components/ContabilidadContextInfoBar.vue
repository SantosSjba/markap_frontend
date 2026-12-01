<script setup lang="ts">
import Badge from '@shared/presentation/components/ui/Badge.vue'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import { CONTABILIDAD_PERIOD_STATUS_LABELS } from '../../features/periodos/domain/period.types'
import { useContabilidadContext } from '../composables/useContabilidadContext'
import { periodName } from '../utils/contabilidad-format'
const { initializing, initError, activeEntity, activePeriod, retryInit } = useContabilidadContext()

const contextLabel = computed(() => {
  if (initializing.value && !activeEntity.value) return 'Cargando empresa y periodo…'
  if (!activeEntity.value) return 'Sin empresa activa'
  const entity = `${activeEntity.value.legalName} · RUC ${activeEntity.value.ruc}`
  if (!activePeriod.value) return `${entity} · sin periodo activo`
  // `label` ya trae el año («Octubre 2026»): no se repite.
  const period = activePeriod.value.label || periodName(activePeriod.value.year, activePeriod.value.month)
  return `${entity} · ${period}`
})

const periodOpen = computed(() => activePeriod.value?.status === 'OPEN')
</script>

<template>
  <div
    class="mb-4 flex flex-col gap-2 rounded-lg border px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-dark"
  >
    <div
      v-if="initError"
      class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 w-full"
    >
      <p class="text-xs flex-1 text-error-500 dark:text-error-400">
        {{ initError }}
      </p>
      <BaseButton variant="secondary" size="sm" @click="retryInit">Reintentar</BaseButton>
    </div>

    <template v-else>
      <div class="flex items-center gap-2 min-w-0 flex-1">
        <AppIcon icon="lucide:building-2" :size="15" color="var(--color-primary)" class="shrink-0" />
        <AppIcon
          v-if="initializing"
          icon="line-md:loading-loop"
          :size="14"
          color="var(--color-primary)"
          class="shrink-0"
        />
        <p class="truncate text-xs sm:text-sm text-gray-500 dark:text-gray-400">
          {{ contextLabel }}
        </p>
        <Badge v-if="activePeriod && !initializing" :variant="periodOpen ? 'primary' : 'neutral'" class="hidden sm:inline-flex shrink-0">{{ CONTABILIDAD_PERIOD_STATUS_LABELS[activePeriod.status] }}</Badge>
      </div>

      <RouterLink
        to="/contabilidad/configuracion?tab=contexto"
        class="inline-flex items-center gap-1 text-xs font-medium shrink-0 hover:underline text-brand-500 dark:text-brand-400"
        title="Cambiar empresa o periodo activo"
      >
        <AppIcon icon="lucide:arrow-left-right" :size="13" />
        Cambiar empresa o periodo
      </RouterLink>
    </template>
  </div>
</template>
