<script setup lang="ts">
import { computed } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import { formatContabilidadDateTime } from '../../../../presentation/utils/contabilidad-format'
import {
  auditPayloadKeyLabel,
  formatAuditSummary,
  formatAuditValue,
  type ContabilidadAuditLogDTO,
} from '../../domain/audit.types'
/**
 * Detalle de un evento de auditoría: cabecera y datos guardados (payload) como lista
 * «campo: valor» con etiquetas en español (sin JSON ni códigos crudos).
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  log: ContabilidadAuditLogDTO | null
  actionLabels: Record<string, string>
  entityTypeLabels: Record<string, string>
}>()

const payloadRows = computed(() =>
  Object.entries(props.log?.payload ?? {}).map(([key, value]) => ({
    key,
    label: auditPayloadKeyLabel(key),
    value: formatAuditValue(key, value),
  })),
)
</script>

<template>
  <BaseModal v-model="open" title="Detalle del evento" size="lg">
    <div v-if="log" class="space-y-5">
      <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Fecha y hora</dt>
          <dd class="text-gray-800 dark:text-white/90">{{ formatContabilidadDateTime(log.createdAt) }}</dd>
        </div>
        <div>
          <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Acción</dt>
          <dd><Badge variant="info">{{ actionLabels[log.action] ?? 'Otra acción' }}</Badge></dd>
        </div>
        <div>
          <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Registro afectado</dt>
          <dd class="text-gray-800 dark:text-white/90">{{ entityTypeLabels[log.entityType] ?? 'Otro' }}</dd>
        </div>
        <div>
          <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Empresa (RUC)</dt>
          <dd class="font-mono text-gray-800 dark:text-white/90">{{ log.legalEntityRuc ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Usuario</dt>
          <dd class="text-gray-800 dark:text-white/90">{{ log.userName ?? (log.userId ? 'Usuario eliminado' : 'Sistema') }}</dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Resumen</dt>
          <dd class="text-gray-800 dark:text-white/90">{{ formatAuditSummary(log.summary) }}</dd>
        </div>
      </dl>

      <div>
        <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Datos registrados</h3>
        <dl
          v-if="payloadRows.length"
          class="divide-y divide-gray-100 rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
        >
          <div
            v-for="r in payloadRows"
            :key="r.key"
            class="flex flex-col gap-0.5 px-3 py-2 text-sm sm:flex-row sm:justify-between sm:gap-4"
          >
            <dt class="shrink-0 text-gray-500 dark:text-gray-400">{{ r.label }}</dt>
            <dd class="min-w-0 break-words text-gray-800 sm:text-right dark:text-white/90">{{ r.value }}</dd>
          </div>
        </dl>
        <p v-else class="text-sm text-gray-500 dark:text-gray-400">Este evento no guardó datos adicionales.</p>
      </div>
    </div>
    <template #footer>
      <div class="flex justify-end">
        <BaseButton variant="outline" @click="open = false">Cerrar</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
