<script setup lang="ts">
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { RouterLink } from 'vue-router'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import { computed } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { CONTABILIDAD_PERIOD_STATUS_LABELS } from '../../features/periodos/domain/period.types'
import { useContabilidadContext } from '../composables/useContabilidadContext'
const {
  initializing,
  initError,
  ready,
  entityOptions,
  activeLegalEntityId,
  setActiveLegalEntity,
  entities,
  activePeriod,
  periods,
  loading,
  setActivePeriod,
  setListYear,
  listYear,
  retryInit,
} = useContabilidadContext()

const yearOptions = computed(() =>
  [listYear.value - 1, listYear.value, listYear.value + 1].map((y) => ({
    value: y,
    label: String(y),
  })),
)

const periodOptions = computed(() =>
  periods.value.map((p) => ({
    value: p.id,
    label: `${p.label} — ${CONTABILIDAD_PERIOD_STATUS_LABELS[p.status]}`,
  })),
)

const selectedEntityId = computed({
  get: () => activeLegalEntityId.value ?? '',
  set: (value: string | number | null) => {
    const entity = (entities.value ?? []).find((e) => e.id === value)
    if (entity) void setActiveLegalEntity(entity)
  },
})

const selectedYear = computed({
  get: () => listYear.value,
  set: (value: string | number | null) => {
    const year = Number(value)
    if (Number.isFinite(year)) void setListYear(year)
  },
})

const selectedPeriodId = computed({
  get: () => activePeriod.value?.id ?? '',
  set: (value: string | number | null) => {
    const period = periods.value.find((p) => p.id === value)
    if (period) setActivePeriod(period)
  },
})

const monthPlaceholder = computed(() => {
  if (initializing.value || loading.value) return 'Cargando…'
  if (!ready.value) return 'Inicializando…'
  if (!periods.value.length) return 'Sin periodos'
  return 'Seleccionar mes…'
})

const busy = computed(() => initializing.value || loading.value)
</script>

<template>
  <section class="w-full space-y-4">
    <div
      v-if="initError"
      class="flex flex-col gap-2 rounded-lg border border-error-500 bg-error-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:bg-error-500/15"
    >
      <p class="text-sm text-error-500 dark:text-error-400">No se pudo cargar el contexto: {{ initError }}</p>
      <BaseButton variant="secondary" size="sm" @click="retryInit">Reintentar</BaseButton>
    </div>

    <FormSectionCard
      title="Contexto contable"
      subtitle="Empresa y mes con los que trabaja todo el módulo"
      help="Asientos, compras, ventas, tributos, libros y reportes usan esta empresa (RUC) y este periodo. El cambio se guarda en este navegador."
    >
      <div class="grid gap-5 lg:grid-cols-3">
        <div class="space-y-1.5">
          <FormSelect
            v-model="selectedEntityId"
            label="Empresa (RUC)"
            help="Cada empresa tiene sus propios periodos, asientos y libros. Solo se ven los datos de la empresa elegida."
            :options="entityOptions"
            :loading="busy"
            :disabled="busy || !entityOptions.length"
            placeholder="Seleccionar empresa…"
          />
        </div>
        <FormSelect
          v-model="selectedYear"
          label="Año"
          help="Ejercicio contable. Si el año no tiene periodos, créelos en Periodos contables."
          :options="yearOptions"
          :disabled="busy || !ready"
          :loading="busy"
        />
        <div class="space-y-1.5">
          <FormSelect
            v-model="selectedPeriodId"
            label="Periodo (mes)"
            help="Mes en el que se registran y consultan las operaciones. Un periodo cerrado no acepta asientos."
            :options="periodOptions"
            :placeholder="monthPlaceholder"
            :disabled="busy || !periods.length"
            :loading="busy"
          />
          <Badge v-if="activePeriod" :variant="activePeriod.status === 'OPEN' ? 'success' : 'neutral'">
            {{ CONTABILIDAD_PERIOD_STATUS_LABELS[activePeriod.status] }}
          </Badge>
        </div>
      </div>
      <p v-if="ready && !periods.length" class="mt-4 text-sm text-gray-500 dark:text-gray-400">
        El año {{ listYear }} no tiene periodos.
        <RouterLink to="/contabilidad/periodos" class="font-medium text-brand-500 hover:underline">Crear periodos</RouterLink>
      </p>
    </FormSectionCard>
  </section>
</template>
