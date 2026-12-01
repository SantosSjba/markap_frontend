<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('produccion')

import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ProduccionDocumentsTable from '../../../documentos/presentation/components/ProduccionDocumentsTable.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { splitCurrencyTotals, sumByCurrency } from '@shared/utils/money'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import {
  useProduccionOrdersAll,
  useProduccionQuotationsAll,
} from '../../../ventas/presentation/composables/useProduccionSales'
import { formatDate } from '../../../ventas/presentation/labels'
import { useProduccionClient } from '../composables/useClients'
/**
 * Ficha del cliente de Producción: cifras clave y pestañas Datos · Cotizaciones · Pedidos ·
 * Pagos (cobrado y saldo de cada pedido, en su moneda) · Documentos.
 */

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const { data: client, isLoading, isError, error, refetch } = useProduccionClient(id)

const salesParams = computed(() => ({ clientId: id.value }))
const hasId = computed(() => !!id.value)
const { data: quotationsRes, isLoading: loadingQuotations } = useProduccionQuotationsAll(salesParams, hasId)
const { data: ordersRes, isLoading: loadingOrders } = useProduccionOrdersAll(salesParams, hasId)
const quotations = computed(() => quotationsRes.value ?? [])
const orders = computed(() => ordersRes.value ?? [])

const openQuotations = computed(() => quotations.value.filter((q) => q.status === 'DRAFT' || q.status === 'SENT'))
const activeOrders = computed(() => orders.value.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED'))
const billableOrders = computed(() => orders.value.filter((o) => o.status !== 'CANCELLED'))
const paid = computed(() =>
  splitCurrencyTotals(sumByCurrency(billableOrders.value, (o) => o.currency, (o) => o.paid)),
)
const pending = computed(() =>
  splitCurrencyTotals(
    sumByCurrency(
      billableOrders.value.filter((o) => o.pending > 0),
      (o) => o.currency,
      (o) => o.pending,
    ),
  ),
)

const { format } = useProduccionMoney()

watch(
  client,
  (c) => {
    if (c && c.clientType !== 'RESIDENTIAL' && c.clientType !== 'CORPORATE') {
      void router.replace(`${PRODUCCION_BASE_PATH}/clientes`)
    }
  },
  { immediate: true },
)

const TABS = [
  { id: 'datos', label: 'Datos', icon: 'lucide:id-card' },
  { id: 'cotizaciones', label: 'Cotizaciones', icon: 'lucide:file-text' },
  { id: 'pedidos', label: 'Pedidos', icon: 'lucide:package' },
  { id: 'pagos', label: 'Pagos', icon: 'lucide:wallet' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (t: unknown): t is TabId => TABS.some((x) => x.id === t)
const activeTab = ref<TabId>(isTab(route.query.tab) ? route.query.tab : 'datos')
watch(activeTab, (tab) => {
  if (route.query.tab !== tab) void router.replace({ query: { ...route.query, tab } })
})
watch(
  () => route.query.tab,
  (t) => {
    if (isTab(t) && t !== activeTab.value) activeTab.value = t
  },
)

const location = computed(() => {
  const a = client.value?.primaryAddress
  if (!a) return '—'
  if (a.locationCustom) {
    const l = a.locationCustom
    return [l.district, l.province, l.department, l.country].filter(Boolean).join(', ')
  }
  const d = a.district
  return [d?.name, d?.province?.name, d?.province?.department?.name].filter(Boolean).join(', ')
})

const goBack = () => router.push(`${PRODUCCION_BASE_PATH}/clientes`)
const goEdit = () => router.push(`${PRODUCCION_BASE_PATH}/clientes/${id.value}/editar`)
const goQuotation = (qid: string) => router.push({ name: 'produccion-ventas-cotizacion-detalle', params: { id: qid } })
const goOrder = (oid: string, tab?: string) =>
  router.push({ name: 'produccion-ventas-pedido-detalle', params: { id: oid }, query: tab ? { tab } : {} })
const goNewQuotation = () =>
  router.push({ path: `${PRODUCCION_BASE_PATH}/ventas/cotizaciones`, query: { new: '1', clientId: id.value } })

const COLUMN_HELP = {
  validUntil: 'Fecha hasta la que se respetan los precios. En rojo si ya venció.',
  promised: 'Fecha de entrega acordada con el cliente. En rojo si el pedido está atrasado.',
  paidPercent: 'Porcentaje del total del pedido que el cliente ya pagó.',
  pending: 'Total del pedido − cobrado: lo que falta cobrar al cliente.',
}

const th = 'border-b border-gray-200 px-4 py-2.5 text-theme-xs font-medium uppercase tracking-wide whitespace-nowrap text-gray-500 dark:border-gray-800 dark:text-gray-400'
const td = 'border-b border-gray-100 px-4 py-3 text-sm dark:border-gray-800'
</script>

<template>
  <div>
    <PageHeader
      :title="client?.fullName ?? 'Cliente'"
      :subtitle="client ? `${client.documentType?.code ?? ''} ${client.documentNumber}` : 'Ficha del cliente'"
      back
      class="mb-6"
      @back="goBack"
    >
      <template #actions>
        <div v-if="client" class="flex shrink-0 flex-wrap items-center gap-2">
          <Badge :variant="client.clientType === 'CORPORATE' ? 'success' : 'info'">
            {{ client.clientType === 'CORPORATE' ? 'Corporativo' : 'Residencial' }}
          </Badge>
          <Badge :variant="client.isActive ? 'success' : 'neutral'">{{ client.isActive ? 'Activo' : 'Inactivo' }}</Badge>
          <BaseButton v-if="canWrite" variant="outline" size="sm" icon="lucide:file-plus" @click="goNewQuotation">
            Nueva cotización
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" size="sm" icon="lucide:pencil" @click="goEdit">Editar</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading" text="Cargando cliente..." class="py-24" />
    <div v-else-if="isError || !client" class="flex flex-col items-center justify-center gap-3 py-16">
      <AppIcon icon="lucide:alert-circle" :size="40" color="var(--color-error)" />
      <p class="max-w-md text-center text-sm font-medium text-error-500 dark:text-error-400">
        {{ isError ? getApiErrorMessage(error) : 'No se encontró el cliente.' }}
      </p>
      <div class="flex gap-2">
        <BaseButton v-if="isError" variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
        <BaseButton variant="outline" size="sm" @click="goBack">Volver al listado</BaseButton>
      </div>
    </div>

    <div v-else class="space-y-6">
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard compact title="Cotizaciones" help="Todas sus cotizaciones. «Abiertas» son las que están en borrador o enviadas." :value="String(quotations.length)" :subtitle="`${openQuotations.length} abiertas`" :loading="loadingQuotations">
          <template #icon><AppIcon icon="lucide:file-text" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Pedidos" help="Todos sus pedidos. «Activos» son los que no están entregados ni cancelados." :value="String(orders.length)" :subtitle="`${activeOrders.length} activos`" :loading="loadingOrders">
          <template #icon><AppIcon icon="lucide:package" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Cobrado" help="Pagos recibidos menos devoluciones, en sus pedidos no cancelados." :value="paid.main" :subtitle="paid.rest || 'en todos sus pedidos'" :loading="loadingOrders">
          <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Por cobrar" help="Lo que aún debe de sus pedidos no cancelados (total menos pagos)." :value="pending.main" :subtitle="pending.rest || 'saldo de pedidos'" :loading="loadingOrders">
          <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <!-- Datos -->
      <div v-if="activeTab === 'datos'" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div class="space-y-6 xl:col-span-2">
          <FormSectionCard title="Identificación y contacto" icon="lucide:id-card" show-icon>
            <dl class="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div><dt class="text-theme-xs text-gray-400">Documento</dt><dd class="font-medium text-gray-800 dark:text-white/90">{{ client.documentType?.name }} · {{ client.documentNumber }}</dd></div>
              <div v-if="client.legalRepresentativeName">
                <dt class="text-theme-xs text-gray-400">Representante legal</dt>
                <dd class="text-gray-800 dark:text-white/90">{{ client.legalRepresentativeName }}<template v-if="client.legalRepresentativePosition"> · {{ client.legalRepresentativePosition }}</template></dd>
              </div>
              <div><dt class="text-theme-xs text-gray-400">Teléfonos</dt><dd class="text-gray-800 dark:text-white/90">{{ [client.primaryPhone, client.secondaryPhone].filter(Boolean).join(' · ') || '—' }}</dd></div>
              <div><dt class="text-theme-xs text-gray-400">Emails</dt><dd class="text-gray-800 dark:text-white/90">{{ [client.primaryEmail, client.secondaryEmail].filter(Boolean).join(' · ') || '—' }}</dd></div>
            </dl>
          </FormSectionCard>
          <FormSectionCard title="Dirección" icon="lucide:map-pin" show-icon>
            <p class="text-sm text-gray-800 dark:text-white/90">{{ client.primaryAddress?.addressLine ?? 'Sin dirección' }}</p>
            <p class="text-sm text-gray-500 dark:text-gray-400">{{ location }}</p>
            <p v-if="client.primaryAddress?.reference" class="mt-1 text-theme-xs text-gray-400">Ref.: {{ client.primaryAddress.reference }}</p>
          </FormSectionCard>
        </div>
        <FormSectionCard title="Notas" icon="lucide:sticky-note" show-icon>
          <p class="text-sm whitespace-pre-wrap text-gray-600 dark:text-gray-400">{{ client.notes || 'Sin notas.' }}</p>
        </FormSectionCard>
      </div>

      <!-- Cotizaciones -->
      <div v-else-if="activeTab === 'cotizaciones'" class="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <LoadingState v-if="loadingQuotations" class="py-12" />
        <table v-else class="w-full min-w-max border-collapse">
          <thead class="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th :class="[th, 'text-left']">Cotización</th>
              <th :class="[th, 'text-left']">Estado</th>
              <th :class="[th, 'text-left']"><span class="inline-flex items-center gap-1">Vigencia <HelpTooltip :text="COLUMN_HELP.validUntil" :size="13" width="w-64" /></span></th>
              <th :class="[th, 'text-right']">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="q in quotations" :key="q.id" class="cursor-pointer hover:bg-gray-50/60 dark:hover:bg-white/[0.02]" @click="goQuotation(q.id)">
              <td :class="td">
                <p class="font-medium text-gray-800 dark:text-white/90">{{ q.code }}<span v-if="q.version > 1" class="text-gray-400"> · v{{ q.version }}</span></p>
                <p class="text-theme-xs text-gray-400">{{ q.linesCount }} línea(s)</p>
              </td>
              <td :class="td"><ProduccionStatusBadge kind="quotation" :status="q.status" /></td>
              <td :class="[td, 'whitespace-nowrap', q.isExpired ? 'text-error-500' : 'text-gray-500']">{{ formatDate(q.validUntil) }}</td>
              <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums text-gray-800 dark:text-white/90']">{{ format(q.total, q.currency) }}</td>
            </tr>
            <tr v-if="!quotations.length">
              <td colspan="4" class="px-4 py-12 text-center text-sm text-gray-400">
                Este cliente aún no tiene cotizaciones.
                <BaseButton v-if="canWrite" variant="link" size="sm" @click="goNewQuotation">Crear cotización</BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pedidos -->
      <div v-else-if="activeTab === 'pedidos'" class="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <LoadingState v-if="loadingOrders" class="py-12" />
        <table v-else class="w-full min-w-max border-collapse">
          <thead class="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th :class="[th, 'text-left']">Pedido</th>
              <th :class="[th, 'text-left']">Estado</th>
              <th :class="[th, 'text-left']"><span class="inline-flex items-center gap-1">Compromiso <HelpTooltip :text="COLUMN_HELP.promised" :size="13" width="w-64" /></span></th>
              <th :class="[th, 'text-right']">Total</th>
              <th :class="[th, 'text-left']"><span class="inline-flex items-center gap-1">Cobrado <HelpTooltip :text="COLUMN_HELP.paidPercent" :size="13" width="w-64" /></span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in orders" :key="o.id" class="cursor-pointer hover:bg-gray-50/60 dark:hover:bg-white/[0.02]" @click="goOrder(o.id)">
              <td :class="td">
                <p class="font-medium text-gray-800 dark:text-white/90">{{ o.code }}</p>
                <p class="text-theme-xs text-gray-400">{{ o.workOrderCode ? `OT ${o.workOrderCode}` : `${o.linesCount} línea(s)` }}</p>
              </td>
              <td :class="td"><ProduccionStatusBadge kind="order" :status="o.status" /></td>
              <td :class="[td, 'whitespace-nowrap', o.isOverdue ? 'text-error-500' : 'text-gray-500']">{{ formatDate(o.promisedDeliveryAt) }}</td>
              <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums text-gray-800 dark:text-white/90']">{{ format(o.total, o.currency) }}</td>
              <td :class="[td, 'whitespace-nowrap tabular-nums']">{{ Math.round(o.paidPercent) }} %</td>
            </tr>
            <tr v-if="!orders.length">
              <td colspan="5" class="px-4 py-12 text-center text-sm text-gray-400">Este cliente aún no tiene pedidos.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagos -->
      <div v-else-if="activeTab === 'pagos'" class="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <LoadingState v-if="loadingOrders" class="py-12" />
        <table v-else class="w-full min-w-max border-collapse">
          <thead class="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th :class="[th, 'text-left']">Pedido</th>
              <th :class="[th, 'text-right']">Total</th>
              <th :class="[th, 'text-right']">Cobrado</th>
              <th :class="[th, 'text-right']"><span class="inline-flex items-center gap-1">Saldo <HelpTooltip :text="COLUMN_HELP.pending" :size="13" width="w-64" /></span></th>
              <th :class="[th, 'text-left']">Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in billableOrders" :key="o.id" class="cursor-pointer hover:bg-gray-50/60 dark:hover:bg-white/[0.02]" @click="goOrder(o.id, 'pagos')">
              <td :class="td">
                <p class="font-medium text-gray-800 dark:text-white/90">{{ o.code }}</p>
                <p class="text-theme-xs text-gray-400">{{ formatDate(o.orderedAt) }}</p>
              </td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ format(o.total, o.currency) }}</td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums text-success-600']">{{ format(o.paid, o.currency) }}</td>
              <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums', o.pending > 0 ? 'text-warning-600' : 'text-gray-500']">{{ format(o.pending, o.currency) }}</td>
              <td :class="td"><ProduccionStatusBadge kind="order" :status="o.status" /></td>
            </tr>
            <tr v-if="!billableOrders.length">
              <td colspan="5" class="px-4 py-12 text-center text-sm text-gray-400">Sin pagos: el cliente no tiene pedidos.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Documentos -->
      <ProduccionDocumentsTable v-else :fixed="{ clientId: id }" />
    </div>
  </div>
</template>
