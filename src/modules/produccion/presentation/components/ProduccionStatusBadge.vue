<script setup lang="ts">
import { computed } from 'vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import {
  produccionStatusMeta,
  type ProduccionStatusKind,
  type ProduccionStatusTone,
} from '../constants/produccion-statuses'

/** ProduccionStatusBadge — estado de un documento de Producción con punto de color y etiqueta. */
const props = defineProps<{ kind: ProduccionStatusKind; status: string }>()

const meta = computed(() => produccionStatusMeta(props.kind, props.status))
const variant = computed(() => (meta.value.tone === 'danger' ? 'error' : meta.value.tone))
const dotClass: Record<ProduccionStatusTone, string> = {
  neutral: 'bg-gray-400',
  info: 'bg-blue-light-500',
  warning: 'bg-warning-500',
  success: 'bg-success-500',
  danger: 'bg-error-500',
  primary: 'bg-brand-500',
}
</script>

<template>
  <Badge :variant="variant">
    <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span class="size-1.5 rounded-full" :class="dotClass[meta.tone]" aria-hidden="true" />
      {{ meta.label }}
    </span>
  </Badge>
</template>
