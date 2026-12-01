<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import { isWorkOrderOpen } from '../../domain/work-order-rules'
import type { ProduccionWorkOrderDetail, UpdateWorkOrderHeaderPayload } from '../../domain/work-orders.types'
import { formatDateTime, formatQty, toDateInput, WO_KIND_LABELS } from '../labels'
import ProduccionOtForm from './ProduccionOtForm.vue'
/** Pestaña Resumen de la OT: muebles a fabricar, cabecera editable (programación y notas) y seguimiento. */

const props = defineProps<{ workOrder: ProduccionWorkOrderDetail; canWrite: boolean }>()
const router = useRouter()
const { updateHeader } = useWorkOrderMutations()
const formId = `produccion-ot-header-${useId()}`
const headerForm = ref<InstanceType<typeof ProduccionOtForm> | null>(null)

const wo = computed(() => props.workOrder)
const open = computed(() => isWorkOrderOpen(wo.value.status))

/** PATCH solo con lo que cambió. */
function diff(p: UpdateWorkOrderHeaderPayload): UpdateWorkOrderHeaderPayload {
  const d = wo.value
  const out: UpdateWorkOrderHeaderPayload = {}
  if (p.priority !== d.priority) out.priority = p.priority
  if ((p.assignedTo ?? null) !== (d.assignedTo ?? null)) out.assignedTo = p.assignedTo
  if ((p.notes ?? null) !== (d.notes ?? null)) out.notes = p.notes
  for (const k of ['scheduledStart', 'scheduledEnd', 'dueAt'] as const) {
    if ((p[k] ?? '') !== toDateInput(d[k])) out[k] = p[k]
  }
  return out
}

async function save(payload: UpdateWorkOrderHeaderPayload) {
  const changes = diff(payload)
  if (!Object.keys(changes).length) {
    void markapAlert.toast.info('Sin cambios')
    return
  }
  try {
    await updateHeader.mutateAsync({ id: wo.value.id, payload: changes })
    await nextTick()
    headerForm.value?.reset()
  } catch {
    void 0
  }
}

const goOrder = (id: string) => router.push({ name: 'produccion-ventas-pedido-detalle', params: { id } })
const goFurniture = (id: string) => router.push({ name: 'produccion-catalogo-detalle', params: { id } })
</script>

<template>
  <div class="space-y-6">
    <FormSectionCard title="Muebles a fabricar" :subtitle="`${wo.lines.length} línea(s) · ${WO_KIND_LABELS[wo.kind]}`">
      <div class="-mx-1 overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-gray-200 text-left text-xs font-medium text-gray-500 dark:border-gray-800 dark:text-gray-400">
              <th class="px-3 py-2">Mueble</th>
              <th class="px-3 py-2 text-right">Cantidad</th>
              <th v-if="wo.kind === 'STOCK'" class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">
                  Producido
                  <HelpTooltip :size="13" width="w-64" text="Unidades que ingresaron al almacén de productos terminados al cerrar la OT." />
                </span>
              </th>
              <th class="px-3 py-2">Notas</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="l in wo.lines" :key="l.id">
              <td class="px-3 py-2">
                <button type="button" class="text-left" @click="goFurniture(l.furnitureId)">
                  <span class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90">{{ l.description || l.furnitureName }}</span>
                  <span class="block text-xs text-gray-500">{{ l.furnitureCode }}</span>
                </button>
              </td>
              <td class="px-3 py-2 text-right tabular-nums">{{ formatQty(l.quantity) }}</td>
              <td v-if="wo.kind === 'STOCK'" class="px-3 py-2 text-right tabular-nums">{{ formatQty(l.producedQty) }}</td>
              <td class="px-3 py-2 text-gray-600 dark:text-gray-400">{{ l.notes || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </FormSectionCard>

    <ProduccionOtForm
      ref="headerForm"
      variant="page"
      :form-id="formId"
      :initial="wo"
      submit-label="Guardar cambios"
      :submitting="updateHeader.isPending.value"
      :can-write="canWrite"
      :readonly="!open"
      @update="save"
    >
      <template #summary>
        <FormSectionCard title="Seguimiento" subtitle="Origen y fechas reales">
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between gap-3">
              <dt class="flex items-center gap-1 text-gray-500">
                Tipo
                <HelpTooltip
                  :size="13"
                  width="w-64"
                  text="OT de pedido: se generó desde un pedido de venta de un cliente. OT de stock: se fabrica para tener en almacén."
                />
              </dt>
              <dd>{{ wo.kind === 'STOCK' ? 'OT de stock' : 'OT de pedido' }}</dd>
            </div>
            <div v-if="wo.kind === 'ORDER'" class="flex justify-between gap-3">
              <dt class="text-gray-500">Cliente</dt>
              <dd class="text-right">{{ wo.clientName ?? '—' }}</dd>
            </div>
            <div v-if="wo.orderId" class="flex justify-between gap-3">
              <dt class="text-gray-500">Pedido</dt>
              <dd><BaseButton variant="link" size="sm" @click="goOrder(wo.orderId!)">{{ wo.orderCode }}</BaseButton></dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="flex items-center gap-1 text-gray-500">
                Inicio real
                <HelpTooltip :size="13" width="w-64" text="Se guarda solo al pulsar «Iniciar». Puede diferir del inicio programado." />
              </dt><dd>{{ formatDateTime(wo.startedAt) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-gray-500">Terminada</dt><dd>{{ formatDateTime(wo.completedAt) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-gray-500">Creada</dt><dd>{{ formatDateTime(wo.createdAt) }}</dd></div>
            <div v-if="wo.legacyCode" class="flex justify-between gap-3"><dt class="text-gray-500">Código anterior</dt><dd>{{ wo.legacyCode }}</dd></div>
          </dl>
        </FormSectionCard>
      </template>
    </ProduccionOtForm>
  </div>
</template>
