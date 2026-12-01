<script setup lang="ts">
import { computed } from 'vue'
import type { CurrencyCode } from '@shared/utils/money'
import { formatMoney } from '@shared/utils/money'
import type { CostBreakdown } from '../../domain/produccion-costing.types'

/** ProduccionCostBreakdown — materiales, mano de obra y gastos (moneda base); utilidad y precio sugerido (moneda del documento). */
const props = defineProps<{
  breakdown: CostBreakdown
  utilityPercent?: number
  suggestedPrice?: number | null
  currency: CurrencyCode
  baseCurrency: CurrencyCode
}>()

const rows = computed(() => [
  { label: 'Materiales', value: props.breakdown.materials },
  { label: 'Mano de obra', value: props.breakdown.labor },
  { label: 'Gastos', value: props.breakdown.extras },
])
const showPricing = computed(() => props.utilityPercent != null || props.suggestedPrice != null)
</script>

<template>
  <dl class="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white text-sm dark:divide-gray-800 dark:border-gray-800 dark:bg-white/3">
    <div v-for="r in rows" :key="r.label" class="flex items-center justify-between px-4 py-2">
      <dt class="text-gray-500 dark:text-gray-400">{{ r.label }}</dt>
      <dd class="tabular-nums text-gray-800 dark:text-white/90">{{ formatMoney(r.value, baseCurrency) }}</dd>
    </div>
    <div class="flex items-center justify-between px-4 py-2 font-semibold">
      <dt class="text-gray-800 dark:text-white/90">Costo total</dt>
      <dd class="tabular-nums text-gray-800 dark:text-white/90">{{ formatMoney(breakdown.total, baseCurrency) }}</dd>
    </div>
    <template v-if="showPricing">
      <div v-if="utilityPercent != null" class="flex items-center justify-between px-4 py-2">
        <dt class="text-gray-500 dark:text-gray-400">Utilidad</dt>
        <dd class="tabular-nums text-gray-800 dark:text-white/90">{{ utilityPercent }} %</dd>
      </div>
      <div v-if="suggestedPrice != null" class="flex items-center justify-between px-4 py-2 font-semibold">
        <dt class="text-gray-800 dark:text-white/90">Precio sugerido</dt>
        <dd class="tabular-nums text-brand-600 dark:text-brand-400">{{ formatMoney(suggestedPrice, currency) }}</dd>
      </div>
    </template>
  </dl>
</template>
