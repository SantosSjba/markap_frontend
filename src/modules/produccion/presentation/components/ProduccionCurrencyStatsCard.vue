<script setup lang="ts">
import type { CurrencyCode } from '@shared/utils/money'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { useProduccionMoney } from '../composables/useProduccionMoney'
/**
 * ProduccionCurrencyStatsCard — misma tarjeta que `StatsCard compact`, pero el valor es un monto
 * por moneda en líneas apiladas (nunca se suman monedas distintas ni se abre una tarjeta por moneda).
 */
withDefaults(
  defineProps<{
    title: string
    amounts: readonly { currency: string; amount: number }[]
    subtitle?: string
    loading?: boolean
    /** La consulta falló: muestra «—» y un aviso, nunca 0 */
    error?: boolean
    /** Ayuda «?» junto al título */
    help?: string
  }>(),
  { subtitle: undefined, loading: false, error: false, help: undefined },
)

const { format, baseCurrency } = useProduccionMoney()
</script>

<template>
  <div
    class="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-3 py-3 sm:gap-3 sm:px-4 dark:border-gray-800 dark:bg-white/3"
  >
    <div
      v-if="$slots.icon"
      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-800 sm:h-10 sm:w-10 dark:bg-gray-800 dark:text-white/90 [&_svg]:size-4! sm:[&_svg]:size-5! [&_svg]:text-current!"
    >
      <slot name="icon" />
    </div>
    <div class="min-w-0 flex-1">
      <span class="flex min-w-0 items-center gap-1 text-theme-xs text-gray-500 dark:text-gray-400">
        <span class="truncate">{{ title }}</span>
        <HelpTooltip v-if="help" :title="title" :text="help" :size="12" width="w-64" />
      </span>
      <div v-if="loading" class="mt-1 h-5 w-14 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
      <template v-else-if="error">
        <span class="block text-lg leading-6 font-bold text-gray-800 dark:text-white/90">—</span>
        <span class="block max-w-full truncate text-theme-xs text-error-500">No se pudo cargar</span>
      </template>
      <template v-else>
        <span
          v-for="a in amounts.length ? amounts : [{ currency: baseCurrency, amount: 0 }]"
          :key="a.currency"
          class="block max-w-full truncate text-base leading-6 font-bold whitespace-nowrap tabular-nums sm:text-lg text-gray-800 dark:text-white/90"
        >
          {{ format(a.amount, a.currency as CurrencyCode) }}
        </span>
        <span v-if="subtitle" class="block max-w-full truncate text-theme-xs text-gray-400 dark:text-gray-500">{{ subtitle }}</span>
      </template>
    </div>
  </div>
</template>
