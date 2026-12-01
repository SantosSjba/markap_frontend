<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useOpenStoredFile } from '@shared/presentation/composables/useOpenStoredFile'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useDeliveryMutations, useProduccionDeliveryDetail, useProduccionOrderDetail } from '../composables/useProduccionSales'
import { DELIVERY_TYPE_LABELS, formatDate, formatDateTime } from '../labels'
import ProduccionEntregaFormModal from '../components/ProduccionEntregaFormModal.vue'
import ProduccionEntregaMarcarModal from '../components/ProduccionEntregaMarcarModal.vue'
import ProduccionEntregaGuiaFirmada from '../components/ProduccionEntregaGuiaFirmada.vue'
/** Ficha de la entrega: cifras clave y pestañas Detalle · Documentos (`?tab=`); acciones editar, marcar entregada, cancelar. */

const { canWrite, canAdmin } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const { data: delivery, isLoading, isError } = useProduccionDeliveryDetail(id)
const { cancel, remove } = useDeliveryMutations()
const { openStoredFile } = useOpenStoredFile(PRODUCCION_APP_SLUG)

const isScheduled = computed(() => delivery.value?.status === 'SCHEDULED')
const editOpen = ref(false)
const markOpen = ref(false)

// Saldo del pedido (KPI): ficha del pedido de la entrega
const orderId = computed(() => delivery.value?.orderId ?? '')
const { data: order, isLoading: loadingOrder } = useProduccionOrderDetail(orderId)
const totalQty = computed(() => (delivery.value?.lines ?? []).reduce((sum, l) => sum + l.quantity, 0))

const TABS = [
  { id: 'detalle', label: 'Detalle', icon: 'lucide:truck' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (t: unknown): t is TabId => TABS.some((x) => x.id === t)
const activeTab = ref<TabId>(isTab(route.query.tab) ? route.query.tab : 'detalle')
watch(activeTab, (tab) => {
  if (route.query.tab !== tab) void router.replace({ query: { ...route.query, tab } })
})
// Atrás/adelante o un enlace con otro `?tab=` en la misma ficha
watch(
  () => route.query.tab,
  (t) => {
    const next = isTab(t) ? t : 'detalle'
    if (activeTab.value !== next) activeTab.value = next
  },
)

// `?mark=1` (acción «Marcar entregada» del listado) abre el modal cuando la entrega carga y se
// conoce el permiso de escritura (como `?new=1`); el parámetro se quita al atenderlo
watch(
  [() => route.query.mark, delivery, canWrite],
  ([flag, d, write]) => {
    if (flag !== '1' || !d || !write) return
    if (d.status === 'SCHEDULED') markOpen.value = true
    const { mark: _m, ...rest } = route.query
    void _m
    void router.replace({ query: rest })
  },
  { immediate: true },
)

const goList = () => router.push({ name: 'produccion-ventas-entregas' })
const goOrder = (orderId: string, tab?: string) =>
  router.push({ name: 'produccion-ventas-pedido-detalle', params: { id: orderId }, query: tab ? { tab } : {} })

async function doCancel() {
  const ok = await markapAlert.confirmDanger({
    title: '¿Cancelar entrega?',
    text: 'Las cantidades vuelven a quedar pendientes en el pedido.',
    confirmText: 'Cancelar entrega',
    cancelText: 'Volver',
  })
  if (!ok) return
  try {
    await cancel.mutateAsync(id.value)
    void markapAlert.toast.success('Entrega cancelada')
  } catch {
    void 0
  }
}

const deleting = ref(false)
async function doDelete() {
  const ok = await markapAlert.confirmDanger({ title: '¿Eliminar entrega?', confirmText: 'Eliminar' })
  if (!ok) return
  deleting.value = true
  try {
    await remove.mutateAsync(id.value)
    void markapAlert.toast.success('Entrega eliminada')
    await goList()
  } catch {
    deleting.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="delivery?.code ?? 'Entrega'"
      :subtitle="delivery ? `${delivery.clientName} · ${DELIVERY_TYPE_LABELS[delivery.deliveryType] ?? delivery.deliveryType}` : undefined"
      back
      @back="goList"
    >
      <template #badges>
        <ProduccionStatusBadge v-if="delivery" kind="delivery" :status="delivery.status" />
      </template>
      <template #actions>
        <div v-if="delivery" class="flex flex-wrap gap-2">
          <BaseButton variant="outline" icon="lucide:shopping-bag" @click="goOrder(delivery.orderId)">{{ delivery.orderCode }}</BaseButton>
          <template v-if="canWrite && isScheduled">
            <BaseButton variant="primary" icon="lucide:package-check" @click="markOpen = true">Marcar entregada</BaseButton>
            <BaseButton variant="outline" icon="lucide:pencil" @click="editOpen = true">Editar</BaseButton>
            <BaseButton variant="outline" icon="lucide:circle-x" :loading="cancel.isPending.value" @click="doCancel">Cancelar</BaseButton>
          </template>
          <BaseButton v-if="isScheduled && canAdmin" variant="danger" :loading="remove.isPending.value" @click="doDelete">Eliminar</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading || deleting" class="py-24" />
    <p v-else-if="isError || !delivery" class="py-16 text-center text-sm text-gray-500">No se encontró la entrega.</p>

    <template v-else>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard
          compact
          :title="delivery.status === 'DELIVERED' ? 'Entregada' : 'Programada'"
          :value="formatDate(delivery.status === 'DELIVERED' ? delivery.deliveredAt : delivery.scheduledAt)"
          :subtitle="delivery.isOverdue ? 'Atrasada' : undefined"
        >
          <template #icon><AppIcon icon="lucide:calendar-clock" :size="20" :class="delivery.isOverdue ? 'text-error-500' : ''" /></template>
        </StatsCard>
        <StatsCard compact title="Tipo" :value="DELIVERY_TYPE_LABELS[delivery.deliveryType] ?? delivery.deliveryType" :subtitle="delivery.deliveryCost != null ? `envío ${format(delivery.deliveryCost, delivery.currency)}` : undefined">
          <template #icon><AppIcon icon="lucide:truck" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Líneas" :value="String(delivery.lines.length)" :subtitle="`${totalQty} unidad(es)`">
          <template #icon><AppIcon icon="lucide:armchair" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Saldo del pedido"
          help="Lo que el cliente aún debe de todo el pedido (total menos pagos), no solo de esta entrega."
          :value="order ? format(order.balance.pending, order.currency) : '—'"
          :subtitle="delivery.orderCode"
          :loading="loadingOrder"
        >
          <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

    <div v-if="activeTab === 'detalle'" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
      <BaseCard padding="none" class="block overflow-hidden xl:col-span-2">
        <div class="border-b border-gray-200 px-4 py-3 text-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90">Muebles</div>
        <div class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="text-left text-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400">
              <th class="px-4 py-2">Mueble</th>
              <th class="px-4 py-2 text-right">Cantidad</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="l in delivery.lines" :key="l.id">
              <td class="px-4 py-2">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ l.description || l.furnitureName }}</span>
                <span class="block text-xs text-gray-500">
                  {{ l.furnitureCode }}
                  <Badge v-if="l.fromStock" variant="success" class="ml-1">De stock</Badge>
                </span>
              </td>
              <td class="whitespace-nowrap px-4 py-2 text-right tabular-nums">{{ l.quantity }}</td>
            </tr>
          </tbody>
        </table>
        </div>
      </BaseCard>

      <FormSectionCard title="Datos de la entrega" subtitle="Pedido, contacto y dirección" class="xl:sticky xl:top-24">
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500">Pedido</dt>
            <dd class="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
              <BaseButton variant="link" size="sm" @click="goOrder(delivery.orderId)">{{ delivery.orderCode }}</BaseButton>
              <ProduccionStatusBadge kind="order" :status="delivery.orderStatus" />
            </dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500">Programada</dt>
            <dd :class="delivery.isOverdue ? 'font-medium text-error-600 dark:text-error-500' : ''">
              {{ formatDateTime(delivery.scheduledAt) }}<template v-if="delivery.isOverdue"> · atrasada</template>
            </dd>
          </div>
          <div v-if="delivery.deliveredAt" class="flex justify-between gap-3"><dt class="text-gray-500">Entregada</dt><dd>{{ formatDateTime(delivery.deliveredAt) }}</dd></div>
          <div class="flex items-center justify-between gap-3">
            <dt class="flex items-center gap-1 text-gray-500">
              Guía firmada
              <HelpTooltip :size="13" width="w-64" text="Guía de remisión firmada por quien recibe los muebles. Es la constancia de que la entrega se realizó." />
            </dt>
            <dd>
              <BaseButton v-if="delivery.signedGuideArchivoId" variant="link" size="sm" @click="openStoredFile({ archivoId: delivery.signedGuideArchivoId })">Abrir guía</BaseButton>
              <BaseButton v-else-if="canWrite && delivery.status !== 'CANCELLED'" variant="link" size="sm" @click="activeTab = 'documentos'">Adjuntar</BaseButton>
            </dd>
          </div>
          <div class="flex justify-between gap-3"><dt class="text-gray-500">Recibe</dt><dd>{{ delivery.recipientName ?? '—' }}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-gray-500">Teléfono</dt><dd>{{ delivery.contactPhone ?? '—' }}</dd></div>
          <div><dt class="text-gray-500">Dirección</dt><dd class="mt-0.5">{{ delivery.address ?? '—' }}</dd></div>
          <div class="flex justify-between gap-3">
            <dt class="flex items-center gap-1 text-gray-500">
              Costo de envío
              <HelpTooltip :size="13" width="w-64" text="Lo que le cuesta a la empresa el traslado. No se cobra al cliente: se resta de la utilidad del pedido en los reportes." />
            </dt>
            <dd class="tabular-nums">{{ delivery.deliveryCost != null ? format(delivery.deliveryCost, delivery.currency) : '—' }}</dd>
          </div>
          <div v-if="delivery.balanceOverrideReason">
            <dt class="text-gray-500">Entregada con saldo — motivo</dt><dd class="mt-0.5">{{ delivery.balanceOverrideReason }}</dd>
          </div>
          <div v-if="delivery.notes"><dt class="text-gray-500">Notas</dt><dd class="mt-0.5 whitespace-pre-line">{{ delivery.notes }}</dd></div>
          <div v-if="delivery.legacyCode" class="flex justify-between gap-3"><dt class="flex items-center gap-1 text-gray-500">Código anterior <HelpTooltip :size="13" width="w-64" text="Código que tenía la entrega en el sistema anterior, para buscarla en registros antiguos." /></dt><dd>{{ delivery.legacyCode }}</dd></div>
        </dl>
      </FormSectionCard>
    </div>

      <div v-else class="space-y-3">
        <ProduccionEntregaGuiaFirmada :delivery="delivery" :can-write="canWrite" />
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Otros documentos del pedido (fotos de instalación, comprobantes) se adjuntan en la pestaña Documentos de
          <BaseButton variant="link" size="sm" @click="goOrder(delivery.orderId, 'documentos')">{{ delivery.orderCode }}</BaseButton>.
        </p>
      </div>
    </template>


    <template v-if="delivery && isScheduled">
      <ProduccionEntregaFormModal v-model:open="editOpen" :delivery="delivery" />
      <ProduccionEntregaMarcarModal v-model:open="markOpen" :delivery="delivery" />
    </template>
  </div>
</template>
