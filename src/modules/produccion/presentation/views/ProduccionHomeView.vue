<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip, { type HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import QuickActionsBar from '@shared/presentation/components/dashboard/QuickActionsBar.vue'
import type { QuickAction } from '@shared/presentation/components/dashboard/quick-actions.types'
import MonthlyBarChart from '@shared/presentation/components/reports/MonthlyBarChart.vue'
import { barItems, periodName } from '@shared/presentation/components/reports/report-period'
import { useAuthStore } from '@modules/auth/presentation/stores/auth.store'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatDate, formatShortDate } from '@shared/utils/formatters'
import { produccionDay } from '../utils/produccion-dates'
import type { CurrencyCode } from '@shared/utils/money'
import ProduccionCurrencyStatsCard from '../components/ProduccionCurrencyStatsCard.vue'
import { useProduccionMoney } from '../composables/useProduccionMoney'
import { useProduccionDashboard } from '../../features/reportes/presentation/composables/useProduccionReportes'
import type { ProduccionDashboard } from '../../features/reportes/domain/reportes.types'
import { amountIn, currenciesIn } from '../../features/reportes/presentation/utils/produccion-report'
/**
 * Dashboard de Producción (patrón Alquileres): acciones rápidas, KPIs compactos, ventas
 * aceptadas por mes (una moneda a la vez), OT por etapa, alertas y actividad reciente.
 */
const router = useRouter()
const authStore = useAuthStore()
const { format, baseCurrency } = useProduccionMoney()

const query = useProduccionDashboard()
const d = computed<ProduccionDashboard | undefined>(() => query.data.value)
const loading = computed(() => query.isPending.value)

const greetingHour = new Date().getHours()
const greeting = greetingHour < 12 ? 'Buenos días' : greetingHour < 19 ? 'Buenas tardes' : 'Buenas noches'
const firstName = computed(() => authStore.user?.firstName ?? 'Usuario')

const quickActions: QuickAction[] = [
  { id: 'nueva-cotizacion', label: 'Nueva cotización', route: '/produccion/ventas/cotizaciones?new=1', icon: 'lucide:plus', primary: true },
  { id: 'nuevo-pedido', label: 'Nuevo pedido', route: '/produccion/ventas/pedidos?new=1', icon: 'lucide:shopping-bag' },
  { id: 'nueva-ot', label: 'Nueva OT de stock', route: '/produccion/taller/ordenes?new=1', icon: 'lucide:clipboard-plus' },
  { id: 'registrar-pago', label: 'Registrar pago', route: { name: 'produccion-ventas-pedidos' }, icon: 'lucide:credit-card' },
  { id: 'nueva-oc', label: 'Nueva OC', route: '/produccion/compras/ordenes?new=1', icon: 'lucide:truck' },
  { id: 'ajuste-stock', label: 'Ajuste de stock', route: { name: 'produccion-almacen-movimientos' }, icon: 'lucide:scale' },
  { id: 'reportes', label: 'Reportes', route: { name: 'produccion-reportes' }, icon: 'lucide:bar-chart-3' },
]

// ── Ventas aceptadas por mes: una moneda a la vez (nunca se suman) ──
const currencies = computed(() => currenciesIn(...(d.value?.monthlyAcceptedSales ?? []).map((m) => m.byCurrency)))
const currency = ref<string>(baseCurrency.value)
// Empieza en la moneda base; si no hay montos en ella, la primera con datos.
watch(baseCurrency, (base, prev) => {
  if (currency.value === prev) currency.value = base
})
watch(
  [currencies, baseCurrency],
  ([list, base]) => {
    if (list.length && !list.includes(currency.value))
      currency.value = list.includes(base) ? base : list[0]!
  },
  { immediate: true },
)
const currencyTabs = computed(() => currencies.value.map((c) => ({ id: c, label: c })))
const money = (n: number, c: string = currency.value) => format(n, c as CurrencyCode)
const salesItems = computed(() => {
  const monthly = d.value?.monthlyAcceptedSales ?? []
  return barItems(
    monthly.map((m) => m.month),
    (k) => amountIn(monthly.find((m) => m.month === k)?.byCurrency, currency.value),
    (k, v) => {
      const n = monthly.find((m) => m.month === k)?.count ?? 0
      return `${periodName(k)}: ${money(v)} · ${n} ${n === 1 ? 'cotización' : 'cotizaciones'}`
    },
  )
})

// ── OT por etapa ──
const stages = computed(() => d.value?.workOrdersByStage ?? [])
const maxStage = computed(() => Math.max(1, ...stages.value.map((s) => s.count)))
const stageLink = (key: string | null): RouteLocationRaw => ({
  name: 'produccion-ordenes-trabajo',
  query: key ? { stage: key } : { status: 'PENDING' },
})

// ── Alertas ──
const alertCount = computed(() => {
  const a = d.value?.alerts
  if (!a) return 0
  return a.overdueDeliveries.count + a.readyWithBalance.count + a.workOrderShortages.count + a.expiringQuotations.count
})
const MAX_ALERT_ITEMS = 3
const ALERTS_HELP: HelpTooltipItem[] = [
  { term: 'Entregas atrasadas', text: 'Entregas programadas cuya fecha ya pasó y aún no se marcan como entregadas.' },
  { term: 'Listos con saldo', text: 'Pedidos listos para entregar que todavía tienen saldo por cobrar.' },
  { term: 'OT con faltante de stock', text: 'Órdenes de trabajo que necesitan más material del que hay disponible. Compre o ajuste el stock.' },
  { term: 'Cotizaciones por vencer', text: 'Cotizaciones abiertas cuya vigencia termina en pocos días. Haga seguimiento al cliente.' },
]
const daysText = (n: number) => (n === 0 ? 'hoy' : n === 1 ? '1 día' : `${n} días`)

// ── Actividad reciente ──
type Activity = ProduccionDashboard['recentActivity'][number]
const activityIcon: Record<Activity['type'], string> = {
  WORK_ORDER: 'lucide:clipboard-list',
  DELIVERY: 'lucide:truck',
  PAYMENT: 'lucide:banknote',
  STOCK_MOVEMENT: 'lucide:package',
}
function activityLink(a: Activity): RouteLocationRaw {
  if (a.type === 'WORK_ORDER') return { name: 'produccion-ot-detalle', params: { id: a.entityId } }
  if (a.type === 'DELIVERY') return { name: 'produccion-ventas-entrega-detalle', params: { id: a.entityId } }
  if (a.type === 'PAYMENT' && a.relatedId)
    return { name: 'produccion-ventas-pedido-detalle', params: { id: a.relatedId }, query: { tab: 'pagos' } }
  return { name: 'produccion-almacen-movimientos', query: a.relatedId ? { materialId: a.relatedId } : undefined }
}
function formatRelativeTime(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return 'Ahora'
  if (mins < 60) return `Hace ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Hace 1 día'
  if (days < 7) return `Hace ${days} días`
  return formatDate(produccionDay(iso), { day: 'numeric', month: 'short' })
}
</script>

<template>
  <div class="space-y-4">
    <!-- ── Saludo ── -->
    <PageHeader :title="`${greeting}, ${firstName}`" subtitle="Resumen del taller: ventas, producción, cobranzas y almacén">
      <template #actions>
        <p class="text-sm shrink-0 text-gray-400 dark:text-gray-500">
          {{ formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }}
        </p>
      </template>
    </PageHeader>

    <!-- ── Acciones rápidas ── -->
    <QuickActionsBar :actions="quickActions" />

    <BaseCard v-if="query.isError.value" class="block space-y-3">
      <p role="alert" class="text-sm text-gray-700 dark:text-gray-300">{{ getApiErrorMessage(query.error.value) }}</p>
      <BaseButton size="sm" @click="query.refetch()">Reintentar</BaseButton>
    </BaseCard>

    <!-- ── KPIs (compactos) ── -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard
        compact
        title="OT activas"
        help="Órdenes de trabajo pendientes o en proceso. Atrasadas: su fecha compromiso ya pasó."
        :value="String(d?.kpis.activeWorkOrders ?? 0)"
        :subtitle="d?.kpis.overdueWorkOrders ? `${d.kpis.overdueWorkOrders} atrasadas` : 'ninguna atrasada'"
        :loading="loading"
      >
        <template #icon><AppIcon icon="lucide:clipboard-list" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Entregas esta semana"
        help="Entregas programadas entre el lunes y el domingo de esta semana que aún no se realizan."
        :value="String(d?.kpis.deliveriesThisWeek ?? 0)"
        :subtitle="d ? `${formatShortDate(d.week.from)} – ${formatShortDate(d.week.to)}` : undefined"
        :loading="loading"
      >
        <template #icon><AppIcon icon="lucide:truck" :size="20" /></template>
      </StatsCard>
      <ProduccionCurrencyStatsCard
        title="Por cobrar"
        :amounts="d?.kpis.receivableByCurrency ?? []"
        subtitle="saldo de pedidos"
        help="Lo que los clientes aún deben de sus pedidos (total menos pagos), en cada moneda."
        :loading="loading"
      >
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
      <StatsCard
        compact
        title="Cotizaciones abiertas"
        help="Cotizaciones en borrador o enviadas que todavía no vencen."
        :value="String(d?.kpis.openQuotations ?? 0)"
        subtitle="borrador y enviadas vigentes"
        :loading="loading"
      >
        <template #icon><AppIcon icon="lucide:file-text" :size="20" /></template>
      </StatsCard>
    </div>

    <!-- ── Ventas por mes + OT por etapa ── -->
    <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <MonthlyBarChart
        class="lg:col-span-3"
        :title="`Ventas aceptadas por mes (${currency}, sin IGV)`"
        :items="salesItems"
        :loading="loading"
        :format-value="(v) => money(v)"
        :empty-text="`Sin ventas aceptadas en ${currency} en los últimos 12 meses`"
      >
        <template #actions>
          <BaseTabs v-if="currencyTabs.length > 1" v-model="currency" :tabs="currencyTabs" variant="segmented" />
        </template>
      </MonthlyBarChart>

      <FormSectionCard class="lg:col-span-2" title="OT por etapa" subtitle="Órdenes de trabajo abiertas" help="Cuántas OT abiertas hay en cada etapa del taller. Toque una etapa para ver esas OT." dense>
        <div v-if="loading" class="h-40 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
        <div v-else-if="stages.some((s) => s.count > 0)" class="space-y-3">
          <div v-for="s in stages" :key="s.stageKey ?? 'pending'">
            <div class="mb-1 flex justify-between text-sm">
              <BaseButton variant="link" :to="stageLink(s.stageKey)">{{ s.label }}</BaseButton>
              <span class="tabular-nums text-gray-800 dark:text-white/90">{{ s.count }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
              <div class="h-full rounded-full bg-brand-500" :style="{ width: `${(s.count / maxStage) * 100}%` }" />
            </div>
          </div>
        </div>
        <p v-else class="py-6 text-center text-sm text-gray-400 dark:text-gray-500">No hay OT abiertas.</p>
      </FormSectionCard>
    </div>

    <!-- ── Alertas + actividad ── -->
    <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <BaseCard padding="none" class="block lg:col-span-3">
        <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-gray-200 dark:border-gray-800">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full" :class="alertCount ? 'bg-error-500 animate-pulse' : 'bg-success-500'" />
            <h3 class="font-semibold text-sm text-gray-800 dark:text-white/90">Pendientes de atención</h3>
            <HelpTooltip title="Pendientes de atención" :items="ALERTS_HELP" label="Ayuda de pendientes" width="w-80" align="start" />
            <Badge v-if="!loading && alertCount" variant="error">{{ alertCount }}</Badge>
          </div>
          <router-link
            v-if="d?.kpis.materialsBelowMin"
            :to="{ name: 'produccion-almacen-materiales' }"
            class="text-xs font-medium text-brand-500 dark:text-brand-400"
          >
            {{ d.kpis.materialsBelowMin }} materiales bajo mínimo →
          </router-link>
        </div>

        <div v-if="loading" class="divide-y divide-gray-100 dark:divide-gray-800">
          <div v-for="i in 4" :key="i" class="flex items-center gap-3 px-5 py-3.5 animate-pulse">
            <div class="flex-1 space-y-1.5">
              <div class="h-3 w-1/3 rounded bg-gray-200 dark:bg-gray-800" />
              <div class="h-3 w-2/3 rounded bg-gray-200 dark:bg-gray-800" />
            </div>
          </div>
        </div>

        <div v-else-if="d && !alertCount" class="flex flex-col items-center justify-center py-10 gap-2 px-5">
          <AppIcon icon="lucide:circle-check-big" :size="40" color="var(--color-success)" />
          <p class="text-sm font-medium text-gray-500 dark:text-gray-400">Todo al día</p>
          <p class="text-xs text-gray-400 dark:text-gray-500">Sin entregas atrasadas, saldos de pedidos listos, faltantes ni cotizaciones por vencer</p>
        </div>

        <div v-else-if="d" class="grid sm:grid-cols-2 divide-y sm:divide-y-0 divide-gray-100 dark:divide-gray-800">
          <!-- Entregas atrasadas -->
          <section class="px-5 py-4 sm:border-r sm:border-b border-gray-100 dark:border-gray-800">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h4 class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Entregas atrasadas</h4>
              <Badge :variant="d.alerts.overdueDeliveries.count ? 'error' : 'neutral'">{{ d.alerts.overdueDeliveries.count }}</Badge>
            </div>
            <ul class="space-y-2">
              <li v-for="a in d.alerts.overdueDeliveries.items.slice(0, MAX_ALERT_ITEMS)" :key="a.id">
                <router-link :to="{ name: 'produccion-ventas-entrega-detalle', params: { id: a.id } }" class="flex items-start justify-between gap-2 rounded-lg -mx-2 px-2 py-1 hover-surface">
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{{ a.code }} · {{ a.clientName }}</span>
                    <span class="block text-xs text-gray-500 dark:text-gray-400">Pedido {{ a.orderCode }} · {{ formatShortDate(a.scheduledDay) }}</span>
                  </span>
                  <Badge variant="error" class="shrink-0">{{ daysText(a.daysLate) }}</Badge>
                </router-link>
              </li>
              <li v-if="!d.alerts.overdueDeliveries.count" class="text-xs text-gray-400 dark:text-gray-500">Ninguna</li>
            </ul>
            <router-link v-if="d.alerts.overdueDeliveries.count > MAX_ALERT_ITEMS" :to="{ name: 'produccion-ventas-entregas' }" class="mt-2 inline-block text-xs font-medium text-brand-500 dark:text-brand-400">
              Ver todas →
            </router-link>
          </section>

          <!-- Pedidos listos con saldo -->
          <section class="px-5 py-4 sm:border-b border-gray-100 dark:border-gray-800">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h4 class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Listos con saldo</h4>
              <Badge :variant="d.alerts.readyWithBalance.count ? 'warning' : 'neutral'">{{ d.alerts.readyWithBalance.count }}</Badge>
            </div>
            <ul class="space-y-2">
              <li v-for="a in d.alerts.readyWithBalance.items.slice(0, MAX_ALERT_ITEMS)" :key="a.id">
                <router-link :to="{ name: 'produccion-ventas-pedido-detalle', params: { id: a.id }, query: { tab: 'pagos' } }" class="flex items-start justify-between gap-2 rounded-lg -mx-2 px-2 py-1 hover-surface">
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{{ a.code }} · {{ a.clientName }}</span>
                    <span class="block text-xs text-gray-500 dark:text-gray-400">Total {{ money(a.total, a.currency) }}</span>
                  </span>
                  <span class="shrink-0 text-sm font-semibold tabular-nums text-warning-600 dark:text-orange-400">{{ money(a.pending, a.currency) }}</span>
                </router-link>
              </li>
              <li v-if="!d.alerts.readyWithBalance.count" class="text-xs text-gray-400 dark:text-gray-500">Ninguno</li>
            </ul>
            <router-link v-if="d.alerts.readyWithBalance.count > MAX_ALERT_ITEMS" :to="{ name: 'produccion-ventas-pedidos' }" class="mt-2 inline-block text-xs font-medium text-brand-500 dark:text-brand-400">
              Ver todos →
            </router-link>
          </section>

          <!-- OT con faltante de stock -->
          <section class="px-5 py-4 sm:border-r border-gray-100 dark:border-gray-800">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h4 class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">OT con faltante de stock</h4>
              <Badge :variant="d.alerts.workOrderShortages.count ? 'error' : 'neutral'">{{ d.alerts.workOrderShortages.count }}</Badge>
            </div>
            <ul class="space-y-2">
              <li v-for="a in d.alerts.workOrderShortages.items.slice(0, MAX_ALERT_ITEMS)" :key="a.workOrderId">
                <router-link :to="{ name: 'produccion-ot-detalle', params: { id: a.workOrderId }, query: { tab: 'materiales' } }" class="block rounded-lg -mx-2 px-2 py-1 hover-surface">
                  <span class="block text-sm font-medium text-gray-800 dark:text-white/90">{{ a.workOrderCode }}</span>
                  <span class="block truncate text-xs text-gray-500 dark:text-gray-400">
                    {{ a.materials.map((m) => `${m.name}: faltan ${m.shortageQty} ${m.unit}`).join(' · ') }}
                  </span>
                </router-link>
              </li>
              <li v-if="!d.alerts.workOrderShortages.count" class="text-xs text-gray-400 dark:text-gray-500">Ninguna</li>
            </ul>
            <router-link v-if="d.alerts.workOrderShortages.count > MAX_ALERT_ITEMS" :to="{ name: 'produccion-ordenes-trabajo' }" class="mt-2 inline-block text-xs font-medium text-brand-500 dark:text-brand-400">
              Ver todas →
            </router-link>
          </section>

          <!-- Cotizaciones por vencer -->
          <section class="px-5 py-4">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h4 class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Cotizaciones por vencer</h4>
              <Badge :variant="d.alerts.expiringQuotations.count ? 'warning' : 'neutral'">{{ d.alerts.expiringQuotations.count }}</Badge>
            </div>
            <ul class="space-y-2">
              <li v-for="a in d.alerts.expiringQuotations.items.slice(0, MAX_ALERT_ITEMS)" :key="a.id">
                <router-link :to="{ name: 'produccion-ventas-cotizacion-detalle', params: { id: a.id } }" class="flex items-start justify-between gap-2 rounded-lg -mx-2 px-2 py-1 hover-surface">
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{{ a.code }} · {{ a.clientName }}</span>
                    <span class="block text-xs text-gray-500 dark:text-gray-400">{{ money(a.total, a.currency) }}</span>
                  </span>
                  <Badge :variant="a.daysLeft <= 2 ? 'error' : 'warning'" class="shrink-0">{{ a.daysLeft === 0 ? 'Vence hoy' : daysText(a.daysLeft) }}</Badge>
                </router-link>
              </li>
              <li v-if="!d.alerts.expiringQuotations.count" class="text-xs text-gray-400 dark:text-gray-500">Ninguna</li>
            </ul>
            <router-link v-if="d.alerts.expiringQuotations.count > MAX_ALERT_ITEMS" :to="{ name: 'produccion-ventas-cotizaciones' }" class="mt-2 inline-block text-xs font-medium text-brand-500 dark:text-brand-400">
              Ver todas →
            </router-link>
          </section>
        </div>
      </BaseCard>

      <BaseCard padding="none" class="block lg:col-span-2">
        <div class="px-5 py-4 border-b border-gray-200 dark:border-gray-800">
          <h3 class="font-semibold text-sm text-gray-800 dark:text-white/90">Actividad reciente</h3>
        </div>
        <div v-if="loading" class="divide-y divide-gray-100 dark:divide-gray-800">
          <div v-for="i in 5" :key="i" class="h-12 mx-5 my-2 rounded animate-pulse bg-gray-100 dark:bg-gray-800" />
        </div>
        <ul v-else-if="d?.recentActivity.length" class="divide-y divide-gray-100 dark:divide-gray-800">
          <li v-for="a in d.recentActivity" :key="`${a.type}-${a.entityId}-${a.occurredAt}`">
            <button type="button" class="flex w-full items-start gap-3 px-5 py-3 text-left hover-surface transition-colors" @click="router.push(activityLink(a))">
              <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-white/80">
                <AppIcon :icon="activityIcon[a.type]" :size="16" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{{ a.title }}</span>
                <span class="block truncate text-xs text-gray-500 dark:text-gray-400">{{ a.detail }}</span>
              </span>
              <span class="shrink-0 text-[11px] text-gray-400 dark:text-gray-500">{{ formatRelativeTime(a.occurredAt) }}</span>
            </button>
          </li>
        </ul>
        <p v-else class="py-10 text-center text-sm text-gray-400 dark:text-gray-500">Sin actividad registrada aún.</p>
      </BaseCard>
    </div>
  </div>
</template>
