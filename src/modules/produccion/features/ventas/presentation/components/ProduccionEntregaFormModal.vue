<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import {
  useDeliveryMutations,
  useProduccionOrderDetail,
  useProduccionOrdersAll,
} from '../composables/useProduccionSales'
import {
  deliveryLineDrafts,
  isOrderDeliverable,
  validateDeliveryLines,
  type DeliveryLineDraft,
} from '../../domain/order-rules'
import { parsePriceInput } from '../../domain/quotation-rules'
import type {
  ProduccionDeliveryDetail,
  ProduccionDeliveryType,
  UpdateDeliveryPayload,
} from '../../domain/sales.types'
import { DELIVERY_TYPE_OPTIONS, fromDateTimeLocal, toDateTimeLocal } from '../labels'
/**
 * ProduccionEntregaFormModal — programa (o edita) una entrega con los muebles y cantidades.
 * Lo pendiente de cada línea viene precargado; las líneas en 0 no se envían.
 * Alta: `orderId` fija el pedido (desde la ficha). Edición: `delivery` (solo SCHEDULED).
 */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{ orderId?: string | null; delivery?: ProduccionDeliveryDetail | null }>(),
  { orderId: null, delivery: null },
)
const emit = defineEmits<{ saved: [delivery: ProduccionDeliveryDetail] }>()

const DELIVERY_TYPE_META: Record<string, { description: string; icon: string }> = {
  DELIVERY: { description: 'Se lleva a la dirección del cliente', icon: 'lucide:truck' },
  PICKUP: { description: 'El cliente recoge en el taller', icon: 'lucide:store' },
  INSTALLATION: { description: 'Entrega con armado en obra', icon: 'lucide:wrench' },
}
const DELIVERY_TYPE_CARDS = DELIVERY_TYPE_OPTIONS.map((o) => ({ ...o, ...DELIVERY_TYPE_META[o.value] }))

const { create, update } = useDeliveryMutations()
const isEdit = computed(() => !!props.delivery)
const fixedOrder = computed(() => isEdit.value || !!props.orderId)

const form = reactive({
  orderId: '',
  deliveryType: 'DELIVERY' as ProduccionDeliveryType,
  scheduledAt: '',
  address: '',
  contactPhone: '',
  recipientName: '',
  deliveryCost: '',
  notes: '',
})
const rows = ref<DeliveryLineDraft[]>([])
const submitted = ref(false)

// Pedidos elegibles (solo en el alta sin pedido fijo)
const ordersEnabled = computed(() => open.value && !fixedOrder.value)
const { data: allOrders, isLoading: loadingOrders } = useProduccionOrdersAll(ref({}), ordersEnabled)
const orderOptions = computed(() =>
  (allOrders.value ?? [])
    .filter((o) => isOrderDeliverable(o.status))
    .map((o) => ({ value: o.id, label: `${o.code} · ${o.clientName}` })),
)

const selectedOrderId = computed(() => form.orderId)
const { data: order, isFetching: loadingOrder } = useProduccionOrderDetail(selectedOrderId)
const currentOrder = computed(() => (order.value && order.value.id === form.orderId ? order.value : null))

function loadRows(keepTyped = false) {
  const o = currentOrder.value
  rows.value = o
    ? deliveryLineDrafts(o.lines, isEdit.value ? props.delivery!.lines : undefined, keepTyped ? rows.value : undefined)
    : []
}
// Pedido nuevo → filas nuevas; mismo pedido refrescado → se recalcula el máximo y se conserva lo escrito
watch(currentOrder, (o, prev) => {
  if (!open.value) return
  loadRows(!!o && o.id === prev?.id)
})

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    submitted.value = false
    const d = props.delivery
    form.orderId = d?.orderId ?? props.orderId ?? ''
    form.deliveryType = d?.deliveryType ?? 'DELIVERY'
    form.scheduledAt = toDateTimeLocal(d?.scheduledAt)
    form.address = d?.address ?? ''
    form.contactPhone = d?.contactPhone ?? ''
    form.recipientName = d?.recipientName ?? ''
    form.deliveryCost = d?.deliveryCost != null ? String(d.deliveryCost) : ''
    form.notes = d?.notes ?? ''
    loadRows()
  },
  { immediate: true },
)

const validation = computed(() => validateDeliveryLines(rows.value))
const costValue = computed(() => parsePriceInput(form.deliveryCost))
const errors = computed(() => ({
  orderId: form.orderId ? '' : 'Elija el pedido',
  deliveryCost: form.deliveryCost.trim() && (costValue.value == null || costValue.value < 0) ? 'Monto no válido' : '',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')
const lineErr = (id: string) => validation.value.lineErrors[id] ?? ''
const notDeliverable = computed(() =>
  currentOrder.value && !isOrderDeliverable(currentOrder.value.status)
    ? 'El pedido debe estar confirmado, en producción o listo para programar entregas.'
    : '',
)

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean) || notDeliverable.value) return
  const v = validation.value
  if (Object.keys(v.lineErrors).length || v.error) return
  const payload: UpdateDeliveryPayload = {
    deliveryType: form.deliveryType,
    scheduledAt: fromDateTimeLocal(form.scheduledAt),
    address: form.address.trim() || null,
    contactPhone: form.contactPhone.trim() || null,
    recipientName: form.recipientName.trim() || null,
    deliveryCost: costValue.value,
    notes: form.notes.trim() || null,
    lines: v.lines,
  }
  try {
    const saved = isEdit.value
      ? await update.mutateAsync({ id: props.delivery!.id, payload })
      : await create.mutateAsync({ ...payload, orderId: form.orderId, lines: v.lines })
    void markapAlert.toast.success(isEdit.value ? 'Entrega actualizada' : `Entrega ${saved.code} programada`)
    emit('saved', saved)
    open.value = false
  } catch {
    void 0
  }
}

const saving = computed(() => create.isPending.value || update.isPending.value)
</script>

<template>
  <BaseModal v-model="open" :title="isEdit ? `Editar entrega ${delivery?.code ?? ''}` : 'Programar entrega'" size="lg" persistent>
    <form id="produccion-entrega-form" class="space-y-5" novalidate @submit.prevent="submit">
      <FormCombobox
        v-if="!fixedOrder"
        v-model="form.orderId"
        :options="orderOptions"
        :loading="loadingOrders"
        label="Pedido"
        help="Solo aparecen pedidos confirmados, en producción o listos. Un pedido pendiente debe confirmarse antes de programar entregas."
        placeholder="Buscar pedido confirmado…"
        required
        :error="err('orderId')"
      />
      <p v-else-if="currentOrder" class="text-sm text-gray-600 dark:text-gray-400">
        Pedido <strong>{{ currentOrder.code }}</strong> · {{ currentOrder.clientName }}
      </p>
      <p v-if="notDeliverable" class="text-sm text-error-500">{{ notDeliverable }}</p>

      <OptionCardGroup
        :model-value="form.deliveryType"
        label="Tipo de entrega"
        help="Despacho: se lleva a la dirección. Recojo: el cliente pasa por el taller. Instalación: se entrega y se arma en obra."
        :columns="3"
        :options="DELIVERY_TYPE_CARDS"
        @update:model-value="form.deliveryType = ($event as ProduccionDeliveryType) || 'DELIVERY'"
      />
      <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
        <FormInput
          v-model="form.scheduledAt"
          class="md:col-span-3"
          type="datetime-local"
          label="Fecha programada"
          help="Día y hora acordados con el cliente. Si pasan sin marcarla como entregada, la entrega figura como atrasada."
        />
        <FormInput
          v-model="form.deliveryCost"
          class="md:col-span-3"
          type="text"
          inputmode="decimal"
          :label="`Costo de envío${currentOrder ? ` (${currentOrder.currency})` : ''}`"
          help="Lo que le cuesta a la empresa el traslado, en la moneda del pedido. No se cobra al cliente: se resta de la utilidad del pedido en los reportes."
          :error="err('deliveryCost')"
        />
        <FormInput v-model="form.address" class="md:col-span-6" label="Dirección" placeholder="Av. Principal 123, distrito" />
        <FormInput v-model="form.recipientName" class="md:col-span-3" label="Recibe" placeholder="Nombre de quien recibe" />
        <FormInput v-model="form.contactPhone" class="md:col-span-3" type="tel" label="Teléfono de contacto" />
      </div>

      <div class="rounded-lg border border-gray-200 dark:border-gray-800">
        <div class="border-b border-gray-200 px-3 py-2 text-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90">
          Muebles a entregar
        </div>
        <LoadingState v-if="form.orderId && !currentOrder && loadingOrder" class="py-6" />
        <p v-else-if="!rows.length" class="px-3 py-6 text-center text-sm text-gray-500">
          {{ form.orderId ? 'El pedido no tiene líneas.' : 'Elija un pedido.' }}
        </p>
        <div v-else class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="text-left text-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400">
              <th class="px-3 py-2">Mueble</th>
              <th class="px-3 py-2 text-right">Pedido</th>
              <th class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Disponible <HelpTooltip :size="13" width="w-64" text="Cantidad que aún se puede incluir: lo pedido menos lo ya entregado o programado en otras entregas." /></span>
              </th>
              <th class="w-28 px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">A entregar <HelpTooltip :size="13" width="w-64" text="Cuántas unidades van en esta entrega. Deje 0 en los muebles que no van; puede programar el resto en otra entrega." /></span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="r in rows" :key="r.orderLineId" class="align-top">
              <td class="px-3 py-2">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ r.description }}</span>
                <span class="block text-xs text-gray-500">
                  {{ r.furnitureCode }}
                  <Badge v-if="r.fromStock" variant="success" class="ml-1">De stock</Badge>
                </span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ r.ordered }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ r.max }}</td>
              <td class="min-w-24 px-3 py-2">
                <FormInput
                  v-model="r.quantity"
                  type="number"
                  min="0"
                  :max="r.max"
                  step="any"
                  size="xs"
                  input-class="text-right"
                  :aria-label="`Cantidad de ${r.description}`"
                  :disabled="r.max <= 0"
                  :error="lineErr(r.orderLineId)"
                />
              </td>
            </tr>
          </tbody>
        </table>
        </div>
        <p v-if="submitted && validation.error" class="px-3 pb-2 text-xs text-error-500">{{ validation.error }}</p>
      </div>

      <FormTextarea v-model="form.notes" label="Notas" :rows="2" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" form="produccion-entrega-form" icon="lucide:truck" :loading="saving">
          {{ isEdit ? 'Guardar' : 'Programar' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
