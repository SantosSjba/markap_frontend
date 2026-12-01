<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import type { ProduccionStockMovement } from '../../domain/inventory.types'
import { SOURCE_TYPE_LABELS } from '../labels'
/** Origen de un movimiento de kardex: enlaza a la OC (recepción) o a la OT (consumo o devolución) cuando hay `sourceId`. */

const props = defineProps<{ movement: ProduccionStockMovement }>()

const label = computed(
  () => SOURCE_TYPE_LABELS[props.movement.sourceType ?? ''] ?? props.movement.sourceType ?? '—',
)
const to = computed(() => {
  const { sourceType, sourceId } = props.movement
  if (!sourceId) return null
  if (sourceType === 'PURCHASE_RECEIPT') return `${PRODUCCION_BASE_PATH}/compras/ordenes/${sourceId}`
  if (sourceType === 'WORK_ORDER' || sourceType === 'RETURN') return `${PRODUCCION_BASE_PATH}/taller/ordenes/${sourceId}`
  return null
})
</script>

<template>
  <RouterLink v-if="to" :to="to" class="text-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400">
    {{ label }}
  </RouterLink>
  <span v-else class="text-sm text-gray-500 dark:text-gray-400">{{ label }}</span>
</template>
