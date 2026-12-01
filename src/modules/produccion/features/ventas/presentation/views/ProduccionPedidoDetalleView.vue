<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ProduccionDocumentsTable from '../../../documentos/presentation/components/ProduccionDocumentsTable.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatDateTime } from '@shared/utils/formatters'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import {
  useOrderMutations,
  useProduccionOrderDetail,
  useProduccionOrderPayments,
} from '../composables/useProduccionSales'
import { formatDate } from '../labels'
import { allowedPaymentKinds, diffOrderHeader, isOrderOpen } from '../../domain/order-rules'
import type { OrderHeaderPayload } from '../../domain/sales.types'
import ProduccionPedidoForm from '../components/ProduccionPedidoForm.vue'
import ProduccionPedidoLineas from '../components/ProduccionPedidoLineas.vue'
import ProduccionPaymentsTable from '../components/ProduccionPaymentsTable.vue'
import ProduccionPagoFormModal from '../components/ProduccionPagoFormModal.vue'
import ProduccionPedidoMaterialesTab from '../components/ProduccionPedidoMaterialesTab.vue'
import ProduccionPedidoEntregasTab from '../components/ProduccionPedidoEntregasTab.vue'
import ProduccionPedidoCancelModal from '../components/ProduccionPedidoCancelModal.vue'
import { useProduccionWorkOrderCostSummary } from '../../../taller/presentation/composables/useProduccionWorkOrders'
import { deviationClass, formatPercentSigned } from '../../../taller/domain/work-order-rules'
/**
 * Ficha del pedido: Resumen · Pagos · Materiales · Producción · Entregas · Documentos (`?tab=`),
 * con las acciones de estado (confirmar, generar OT, marcar listo, cancelar).
 */

const { canWrite, canAdmin } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const TABS = [
  { id: 'resumen', label: 'Resumen', icon: 'lucide:layout-dashboard' },
  { id: 'pagos', label: 'Pagos', icon: 'lucide:wallet' },
  { id: 'materiales', label: 'Materiales', icon: 'lucide:layers' },
  { id: 'produccion', label: 'Producción', icon: 'lucide:factory' },
  { id: 'entregas', label: 'Entregas', icon: 'lucide:truck' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (v: unknown): v is TabId => TABS.some((t) => t.id === v)
const activeTab = computed<TabId>({
  get: () => {
    const q = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
    return isTab(q) ? q : 'resumen'
  },
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})

const { data: order, isLoading, isError } = useProduccionOrderDetail(id)
const m = useOrderMutations()
// En PENDING también se cargan: «Eliminar» exige que no haya ningún pago (ni anulado)
const paymentsEnabled = computed(() => activeTab.value === 'pagos' || order.value?.status === 'PENDING')
const { data: payments, isFetching: loadingPayments } = useProduccionOrderPayments(id, paymentsEnabled)

const status = computed(() => order.value?.status)
const isPending = computed(() => status.value === 'PENDING')
const isOpen = computed(() => (status.value ? isOrderOpen(status.value) : false))
const editable = computed(() => isPending.value && canWrite.value)
const canConfirm = computed(() => isPending.value && (order.value?.lines.length ?? 0) > 0)
const canCreateWo = computed(() => status.value === 'CONFIRMED' && !order.value?.workOrderId)
const canMarkReady = computed(() => status.value === 'IN_PRODUCTION')
const canDelete = computed(() => isPending.value && !!payments.value && payments.value.data.length === 0)

const goList = () => router.push({ name: 'produccion-ventas-pedidos' })
const goQuotation = (qid: string) => router.push({ name: 'produccion-ventas-cotizacion-detalle', params: { id: qid } })
const goWorkOrder = (wid: string) => router.push({ name: 'produccion-ot-detalle', params: { id: wid } })

// ── Acciones ──────────────────────────────────────────────────────────────
async function doConfirm() {
  const o = order.value
  if (!o) return
  const ok = o.hasDeposit
    ? await markapAlert.confirm({
        title: '¿Confirmar pedido?',
        text: 'Se congelan los costos estimados de las líneas y ya no se podrán editar.',
        confirmText: 'Confirmar',
      })
    : await markapAlert.confirm({
        title: '¿Confirmar sin adelanto?',
        text: `No hay adelanto registrado (sugerido ${format(o.suggestedDeposit, o.currency)}). Se puede confirmar igual; las líneas ya no se podrán editar.`,
        icon: 'warning',
        confirmText: 'Confirmar sin adelanto',
      })
  if (!ok) return
  try {
    const r = await m.confirm.mutateAsync(o.id)
    if (r.hasDeposit) void markapAlert.toast.success('Pedido confirmado')
    else void markapAlert.toast.warning('Pedido confirmado sin adelanto')
  } catch {
    void 0
  }
}

async function doCreateWo() {
  const ok = await markapAlert.confirm({
    title: '¿Generar orden de trabajo?',
    text: 'Se creará una OT con los muebles del pedido (sin las líneas que salen de stock terminado).',
    confirmText: 'Generar OT',
  })
  if (!ok) return
  try {
    const r = await m.createWorkOrder.mutateAsync(id.value)
    void markapAlert.toast.success(`OT ${r.workOrderCode ?? ''} creada`)
  } catch {
    void 0
  }
}

async function doMarkReady() {
  const ok = await markapAlert.confirm({ title: '¿Marcar el pedido como listo?', confirmText: 'Marcar listo' })
  if (!ok) return
  try {
    await m.markReady.mutateAsync(id.value)
    void markapAlert.toast.success('Pedido listo para entregar')
  } catch {
    void 0
  }
}

const cancelOpen = ref(false)
const deleting = ref(false)
async function doDelete() {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar pedido?',
    text: 'Se borran el pedido y sus líneas (y las fichas a medida que nadie más use).',
    confirmText: 'Eliminar',
  })
  if (!ok) return
  deleting.value = true
  try {
    await m.remove.mutateAsync(id.value)
    void markapAlert.toast.success('Pedido eliminado')
    await goList()
  } catch {
    deleting.value = false
  }
}

// ── Resumen: cabecera ─────────────────────────────────────────────────────
const formId = `produccion-pedido-edit-${useId()}`
const headerForm = ref<InstanceType<typeof ProduccionPedidoForm> | null>(null)
async function saveHeader(payload: OrderHeaderPayload) {
  const o = order.value
  if (!o) return
  const diff = diffOrderHeader(o, payload)
  if (!Object.keys(diff).length) {
    void markapAlert.toast.info('Sin cambios')
    return
  }
  if ((diff.currency !== undefined || diff.exchangeRate !== undefined) && o.lines.length) {
    const ok = await markapAlert.confirm({
      title: '¿Cambiar moneda o tipo de cambio?',
      text: 'Los precios de las líneas no se convierten: revíselos después de guardar.',
      confirmText: 'Guardar',
    })
    if (!ok) return
  }
  try {
    await m.update.mutateAsync({ id: o.id, payload: diff })
    void markapAlert.toast.success('Pedido guardado')
    await nextTick()
    headerForm.value?.reset()
  } catch {
    void 0
  }
}

// ── Pagos ─────────────────────────────────────────────────────────────────
const payOpen = ref(false)
const canPay = computed(() => canWrite.value && !!order.value && allowedPaymentKinds(order.value).length > 0)

const progress = computed(() => Math.max(0, Math.min(100, order.value?.workOrder?.progressPercent ?? 0)))
// Estimado vs real de la OT (solo al abrir la pestaña Producción)
const woCostId = computed(() => (activeTab.value === 'produccion' ? (order.value?.workOrder?.id ?? '') : ''))
const { data: woCost, isPending: loadingWoCost } = useProduccionWorkOrderCostSummary(woCostId)
const woCostRows = computed(() => {
  const c = woCost.value
  if (!c) return []
  return [
    { label: 'Materiales', est: c.estimated.materials, act: c.actual.materials, dev: c.deviation.materials },
    { label: 'Mano de obra', est: c.estimated.labor, act: c.actual.labor, dev: c.deviation.labor },
    { label: 'Gastos', est: c.estimated.extras, act: c.actual.extras, dev: c.deviation.extras },
    { label: 'Total', est: c.estimated.total, act: c.actual.total, dev: c.deviation.total },
  ]
})
const COST_HELP = {
  estimated: 'Costo calculado al confirmar el pedido (materiales, mano de obra y gastos). Ya no cambia.',
  actual: 'Lo que realmente se gastó en la OT: materiales consumidos, horas registradas y gastos.',
  deviation: 'Real − estimado. En rojo, se gastó más de lo previsto; en verde, menos.',
}
const paidPercent = computed(() => order.value?.balance.paidPercent ?? 0)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="order?.code ?? 'Pedido'"
      :subtitle="order ? `${order.clientName} · ${order.currency}` : undefined"
      back
      @back="goList"
    >
      <template #badges>
        <ProduccionStatusBadge v-if="order" kind="order" :status="order.status" />
      </template>
      <template #actions>
        <div v-if="order" class="flex flex-wrap gap-2">
          <BaseButton v-if="order.quotation" variant="outline" icon="lucide:file-text" @click="goQuotation(order.quotation.id)">
            {{ order.quotation.code }}
          </BaseButton>
          <template v-if="canWrite">
            <BaseButton
              v-if="isPending"
              variant="primary"
              icon="lucide:circle-check"
              :disabled="!canConfirm"
              :title="canConfirm ? undefined : 'Agregue al menos una línea'"
              :loading="m.confirm.isPending.value"
              @click="doConfirm"
            >
              Confirmar
            </BaseButton>
            <BaseButton v-if="canCreateWo" variant="primary" icon="lucide:hammer" :loading="m.createWorkOrder.isPending.value" @click="doCreateWo">
              Generar OT
            </BaseButton>
            <BaseButton v-if="canMarkReady" variant="outline" icon="lucide:package-check" :loading="m.markReady.isPending.value" @click="doMarkReady">
              Marcar listo
            </BaseButton>
            <BaseButton v-if="isOpen" variant="outline" icon="lucide:circle-x" @click="cancelOpen = true">Cancelar</BaseButton>
          </template>
          <BaseButton v-if="canDelete && canAdmin" variant="danger" :loading="m.remove.isPending.value" @click="doDelete">Eliminar</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading || deleting" class="py-24" />
    <p v-else-if="isError || !order" class="py-16 text-center text-sm text-gray-500">No se encontró el pedido.</p>

    <template v-else>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard compact title="Total" :value="format(order.totals.total, order.currency)" :subtitle="order.igvEnabled ? `incluye IGV ${order.igvPercent} %` : 'sin IGV'">
          <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Cobrado" help="Pagos recibidos menos devoluciones." :value="format(order.balance.paid, order.currency)" :subtitle="order.hasDeposit ? `${paidPercent.toFixed(0)} % del total` : 'sin adelanto'">
          <template #icon><AppIcon icon="lucide:hand-coins" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Pendiente" help="Lo que falta cobrar: total menos lo cobrado." :value="format(order.balance.pending, order.currency)" :subtitle="`adelanto sugerido ${format(order.suggestedDeposit, order.currency)}`">
          <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Fecha compromiso" :value="formatDate(order.promisedDeliveryAt)" :subtitle="order.isOverdue ? 'Atrasado' : undefined">
          <template #icon>
            <AppIcon icon="lucide:calendar-clock" :size="20" :class="order.isOverdue ? 'text-error-500' : ''" />
          </template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <!-- Resumen -->
      <div v-if="activeTab === 'resumen'" class="space-y-6">
        <ProduccionPedidoLineas :order="order" :editable="editable" />
        <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
          <div class="space-y-6 xl:col-span-2">
            <ProduccionPedidoForm
              ref="headerForm"
              :initial="order"
              :form-id="formId"
              :readonly="!isOpen"
              :commercial-locked="!isPending"
              :can-write="canWrite"
              @submit="saveHeader"
            />
            <div v-if="canWrite && isOpen" class="flex justify-end">
              <BaseButton type="submit" :form="formId" variant="primary" icon="lucide:save" class="w-full sm:w-auto" :loading="m.update.isPending.value">Guardar cambios</BaseButton>
            </div>
          </div>
          <FormSectionCard title="Seguimiento" subtitle="Origen, fechas y orden de trabajo" class="xl:sticky xl:top-24">
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Fecha del pedido</dt><dd>{{ formatDate(order.orderedAt) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Creado</dt><dd>{{ formatDateTime(order.createdAt) }}</dd></div>
              <div v-if="order.quotation" class="flex justify-between gap-3">
                <dt class="text-gray-500">Cotización</dt>
                <dd><BaseButton variant="link" size="sm" @click="goQuotation(order.quotation.id)">{{ order.quotation.code }}</BaseButton></dd>
              </div>
              <div v-else class="flex justify-between gap-3"><dt class="text-gray-500">Origen</dt><dd>Pedido directo</dd></div>
              <div v-if="order.workOrder" class="flex justify-between gap-3">
                <dt class="text-gray-500">OT</dt>
                <dd><BaseButton variant="link" size="sm" @click="goWorkOrder(order.workOrder.id)">{{ order.workOrder.code }}</BaseButton></dd>
              </div>
              <div v-if="order.currency !== order.baseCurrency" class="flex justify-between gap-3">
                <dt class="flex items-center gap-1 text-gray-500">
                  Tipo de cambio
                  <HelpTooltip :size="13" width="w-64" :text="`${order.baseCurrency} por 1 ${order.currency} usados en este pedido.`" />
                </dt>
                <dd class="tabular-nums">{{ order.exchangeRate ?? '—' }}</dd>
              </div>
              <div v-if="order.legacyCode" class="flex justify-between gap-3"><dt class="flex items-center gap-1 text-gray-500">Código anterior <HelpTooltip :size="13" width="w-64" text="Código que tenía el pedido en el sistema anterior, para buscarlo en registros antiguos." /></dt><dd>{{ order.legacyCode }}</dd></div>
            </dl>
          </FormSectionCard>
        </div>
      </div>

      <!-- Pagos -->
      <div v-else-if="activeTab === 'pagos'" class="space-y-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Cobrado neto <strong>{{ format(order.balance.paid, order.currency) }}</strong> de {{ format(order.totals.total, order.currency) }}
            · pendiente <strong>{{ format(order.balance.pending, order.currency) }}</strong>
          </p>
          <BaseButton v-if="canPay" variant="primary" size="sm" icon="lucide:plus" class="w-full shrink-0 sm:w-auto" @click="payOpen = true">Registrar pago</BaseButton>
        </div>
        <ProduccionPaymentsTable
          :order-id="order.id"
          :payments="payments?.data ?? []"
          :currency="order.currency"
          :loading="loadingPayments"
          :can-void="canWrite"
        />
        <ProduccionPagoFormModal v-model:open="payOpen" :order="order" />
      </div>

      <ProduccionPedidoMaterialesTab v-else-if="activeTab === 'materiales'" :order="order" :can-write="canWrite" />

      <!-- Producción -->
      <div v-else-if="activeTab === 'produccion'" class="space-y-4">
        <BaseCard class="block">
          <div v-if="order.workOrder" class="space-y-3">
            <div class="flex flex-wrap items-center gap-3">
              <AppIcon icon="lucide:hammer" :size="18" class="text-gray-500" />
              <BaseButton variant="link" @click="goWorkOrder(order.workOrder.id)">{{ order.workOrder.code }}</BaseButton>
              <ProduccionStatusBadge kind="workOrder" :status="order.workOrder.status" />
              <span class="ml-auto text-sm tabular-nums text-gray-600 dark:text-gray-400">{{ progress.toFixed(0) }} % de avance</span>
            </div>
            <div class="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
              <div class="h-full rounded-full bg-brand-500" :style="{ width: `${progress}%` }" />
            </div>
          </div>
          <div v-else class="flex flex-col items-center gap-3 py-6 text-center">
            <AppIcon icon="lucide:hammer" :size="28" class="text-gray-400" />
            <p class="text-sm text-gray-500 dark:text-gray-400">
              {{ isPending ? 'Confirme el pedido para generar la orden de trabajo.' : 'Este pedido no tiene orden de trabajo.' }}
            </p>
            <BaseButton v-if="canWrite && canCreateWo" variant="primary" icon="lucide:hammer" :loading="m.createWorkOrder.isPending.value" @click="doCreateWo">
              Generar OT
            </BaseButton>
          </div>
        </BaseCard>
        <BaseCard v-if="order.workOrder" padding="none" class="block overflow-hidden">
          <div class="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
            <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Costo de producción: estimado vs real</h3>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              Montos en {{ order.baseCurrency }}.
            </p>
          </div>
          <LoadingState v-if="loadingWoCost" class="py-8" />
          <div v-else-if="woCost" class="overflow-x-auto">
            <table class="min-w-full text-sm">
              <thead class="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
                <tr class="text-xs font-medium uppercase tracking-wide whitespace-nowrap text-gray-500 dark:text-gray-400">
                  <th class="px-4 py-2.5 text-left">Rubro</th>
                  <th class="px-4 py-2.5 text-right">
                    <span class="inline-flex items-center gap-1">Estimado (pedido) <HelpTooltip :text="COST_HELP.estimated" :size="13" width="w-64" /></span>
                  </th>
                  <th class="px-4 py-2.5 text-right">
                    <span class="inline-flex items-center gap-1">Real <HelpTooltip :text="COST_HELP.actual" :size="13" width="w-64" /></span>
                  </th>
                  <th class="px-4 py-2.5 text-right">
                    <span class="inline-flex items-center gap-1">Desviación <HelpTooltip :text="COST_HELP.deviation" :size="13" width="w-64" /></span>
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
                <tr v-for="r in woCostRows" :key="r.label" :class="r.label === 'Total' ? 'font-semibold' : ''">
                  <td class="px-4 py-2.5">{{ r.label }}</td>
                  <td class="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">{{ format(r.est, order.baseCurrency) }}</td>
                  <td class="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">{{ format(r.act, order.baseCurrency) }}</td>
                  <td class="whitespace-nowrap px-4 py-2.5 text-right tabular-nums" :class="deviationClass(r.dev)">
                    {{ format(r.dev, order.baseCurrency) }}<template v-if="r.label === 'Total'"> · {{ formatPercentSigned(woCost.deviationPercent) }}</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCard>
      </div>

      <ProduccionPedidoEntregasTab v-else-if="activeTab === 'entregas'" :order="order" :can-write="canWrite" />

      <ProduccionDocumentsTable v-else :fixed="{ orderId: order.id }" />
    </template>

    <ProduccionPedidoCancelModal v-if="order" v-model:open="cancelOpen" :order="order" @go-payments="activeTab = 'pagos'" />
  </div>
</template>
