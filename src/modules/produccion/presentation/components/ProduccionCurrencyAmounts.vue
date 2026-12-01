<script setup lang="ts">
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../composables/useProduccionMoney'
/**
 * ProduccionCurrencyAmounts — montos por moneda apilados (una línea por moneda) para celdas de
 * tablas y listas. Nunca suma monedas distintas; sin montos muestra `emptyText`.
 */
withDefaults(
  defineProps<{
    amounts: readonly { currency: string; amount: number }[] | undefined
    emptyText?: string
  }>(),
  { emptyText: '—' },
)
const { format } = useProduccionMoney()
</script>

<template>
  <span v-if="!amounts?.length" class="text-gray-400 dark:text-gray-500">{{ emptyText }}</span>
  <template v-else>
    <span v-for="a in amounts" :key="a.currency" class="block whitespace-nowrap tabular-nums">
      {{ format(a.amount, a.currency as CurrencyCode) }}
    </span>
  </template>
</template>
