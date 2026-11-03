<script setup lang="ts">
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import { formatMoney } from '@shared/utils/money'
import type { CompanyAccountTotal } from '../../domain/company-account.types'
/** Montos por cuenta de la empresa y moneda (sin mezclar monedas) */
withDefaults(
  defineProps<{
    totals: CompanyAccountTotal[]
    emptyText?: string
    /** Texto del conteo, ej. «cobros», «pagos» */
    countLabel?: string
  }>(),
  { emptyText: 'Sin pagos en el periodo.', countLabel: 'pagos' },
)
</script>

<template>
  <ul v-if="totals.length" class="divide-y divide-gray-100 dark:divide-gray-800">
    <li v-for="t in totals" :key="`${t.accountId}-${t.currency}`" class="flex items-center gap-3 py-2.5">
      <AppIcon
        :icon="t.accountId ? 'lucide:landmark' : 'lucide:circle-help'"
        :size="16"
        class="shrink-0 text-gray-400 dark:text-gray-500"
      />
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm" :class="t.accountId ? 'text-gray-800 dark:text-white/90' : 'italic text-gray-500 dark:text-gray-400'">
          {{ t.label }}
        </p>
        <p class="text-theme-xs text-gray-400 dark:text-gray-500">{{ t.count }} {{ countLabel }}</p>
      </div>
      <span class="shrink-0 font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ formatMoney(t.amount, t.currency) }}</span>
    </li>
  </ul>
  <p v-else class="text-sm text-gray-400 dark:text-gray-500">{{ emptyText }}</p>
</template>
