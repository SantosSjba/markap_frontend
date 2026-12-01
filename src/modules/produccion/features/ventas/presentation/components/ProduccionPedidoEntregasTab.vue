<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionDeliveriesList } from '../composables/useProduccionSales'
import { isOrderDeliverable } from '../../domain/order-rules'
import type { ListDeliveriesParams, ProduccionOrderDetail } from '../../domain/sales.types'
import { DELIVERY_TYPE_LABELS, formatDateTime } from '../labels'
import ProduccionEntregaFormModal from './ProduccionEntregaFormModal.vue'
/** ProduccionPedidoEntregasTab — entregado / programado / pendiente por línea y entregas del pedido. */

const props = defineProps<{ order: ProduccionOrderDetail; canWrite: boolean }>()

const router = useRouter()
const params = computed<ListDeliveriesParams>(() => ({ page: 1, limit: 100, orderId: props.order.id }))
const { data, isLoading } = useProduccionDeliveriesList(params)
const deliveries = computed(() => data.value?.data ?? [])

const lines = computed(() => [...props.order.lines].sort((a, b) => a.sortOrder - b.sortOrder))
const hasPending = computed(() => lines.value.some((l) => l.pendingQty > 0))
const canSchedule = computed(() => props.canWrite && isOrderDeliverable(props.order.status) && hasPending.value)
const scheduleTitle = computed(() => {
  if (!isOrderDeliverable(props.order.status)) return 'Confirme el pedido para programar entregas'
  if (!hasPending.value) return 'No queda nada por programar'
  return undefined
})

const COLUMN_HELP = {
  delivered: 'Unidades que el cliente ya recibió (entregas marcadas como realizadas).',
  scheduled: 'Unidades incluidas en entregas programadas que aún no se realizan.',
  pending: 'Pedido − entregado − programado: lo que falta programar.',
}

const formOpen = ref(false)
const goDelivery = (id: string) => router.push({ name: 'produccion-ventas-entrega-detalle', params: { id } })
</script>

<template>
  <div class="space-y-4">
    <BaseCard padding="none" class="block overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-gray-800 dark:text-white/90">Avance de entrega</p>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ order.fullyDelivered ? 'Todo entregado.' : 'Se permiten entregas parciales.' }}
          </p>
        </div>
        <span v-if="canWrite" class="flex shrink-0" :title="scheduleTitle">
          <BaseButton variant="primary" size="sm" icon="lucide:truck" class="w-full sm:w-auto" :disabled="!canSchedule" @click="formOpen = true">
            Programar entrega
          </BaseButton>
        </span>
      </div>
      <p v-if="!lines.length" class="px-4 py-8 text-center text-sm text-gray-500">Sin líneas.</p>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-gray-200 text-left text-xs font-medium whitespace-nowrap text-gray-500 dark:border-gray-800 dark:text-gray-400">
              <th class="px-4 py-2">Mueble</th>
              <th class="px-4 py-2 text-right">Pedido</th>
              <th class="px-4 py-2 text-right">
                <span class="inline-flex items-center gap-1">Entregado <HelpTooltip :text="COLUMN_HELP.delivered" :size="13" width="w-64" /></span>
              </th>
              <th class="px-4 py-2 text-right">
                <span class="inline-flex items-center gap-1">Programado <HelpTooltip :text="COLUMN_HELP.scheduled" :size="13" width="w-64" /></span>
              </th>
              <th class="px-4 py-2 text-right">
                <span class="inline-flex items-center gap-1">Pendiente <HelpTooltip :text="COLUMN_HELP.pending" :size="13" width="w-64" /></span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="l in lines" :key="l.id">
              <td class="px-4 py-2">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ l.description }}</span>
                <span class="block text-xs text-gray-500">
                  {{ l.furnitureCode }}
                  <Badge v-if="l.fromStock" variant="success" class="ml-1">De stock</Badge>
                </span>
              </td>
              <td class="px-4 py-2 text-right tabular-nums">{{ l.quantity }}</td>
              <td class="px-4 py-2 text-right tabular-nums">{{ l.deliveredQty }}</td>
              <td class="px-4 py-2 text-right tabular-nums">{{ l.scheduledQty }}</td>
              <td class="px-4 py-2 text-right font-medium tabular-nums" :class="l.pendingQty > 0 ? 'text-warning-600 dark:text-warning-500' : 'text-gray-400'">
                {{ l.pendingQty }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>

    <BaseCard padding="none" class="block overflow-hidden">
      <div class="border-b border-gray-200 px-4 py-3 text-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90">Entregas</div>
      <LoadingState v-if="isLoading" class="py-8" />
      <p v-else-if="!deliveries.length" class="px-4 py-8 text-center text-sm text-gray-500">Sin entregas programadas.</p>
      <ul v-else class="divide-y divide-gray-100 dark:divide-gray-800">
        <li v-for="d in deliveries" :key="d.id" class="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
          <button type="button" class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90" @click="goDelivery(d.id)">{{ d.code }}</button>
          <ProduccionStatusBadge kind="delivery" :status="d.status" />
          <span class="text-gray-500">{{ DELIVERY_TYPE_LABELS[d.deliveryType] ?? d.deliveryType }}</span>
          <span class="min-w-0 flex-1 truncate text-gray-600 dark:text-gray-400">{{ d.linesSummary }}</span>
          <span class="whitespace-nowrap" :class="d.isOverdue ? 'font-medium text-error-600 dark:text-error-500' : 'text-gray-600 dark:text-gray-400'">
            {{ formatDateTime(d.status === 'DELIVERED' ? d.deliveredAt : d.scheduledAt) }}
            <template v-if="d.isOverdue"> · atrasada</template>
          </span>
        </li>
      </ul>
    </BaseCard>

    <ProduccionEntregaFormModal v-model:open="formOpen" :order-id="order.id" />
  </div>
</template>
