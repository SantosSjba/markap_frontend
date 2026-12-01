<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@modules/auth/presentation/stores/auth.store'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import QuickActionsBar from '@shared/presentation/components/dashboard/QuickActionsBar.vue'
import type { QuickAction } from '@shared/presentation/components/dashboard/quick-actions.types'
import { formatDate } from '@shared/utils/formatters'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadContext } from '../composables/useContabilidadContext'
import { useContabilidadReportsDashboard } from '../../features/reportes-financieros/presentation/composables/useContabilidadReports'
import { useFinancialReportFilters } from '../../features/reportes-financieros/presentation/composables/useFinancialReportFilters'
import type { ContabilidadDashboardKpiDTO } from '../../features/reportes-financieros/domain/reports.types'
import { formatPen } from '../../features/asientos/domain/journal.utils'
import { formatContabilidadDate, formatContabilidadDateTime, periodName } from '../utils/contabilidad-format'
import { DASHBOARD_KPIS, HOME_HELP } from '../constants/home.labels'

const authStore = useAuthStore()
const { activePeriod, initializing, ready, initError } = useContabilidadContext()
// Misma selección compartida que Reportes (periodo / acumulado / rango, comparativo y empresa).
const { query: reportQuery } = useFinancialReportFilters()

const { data: dashboard, isLoading, isError, error, refetch } = useContabilidadReportsDashboard(reportQuery)

const greetingHour = new Date().getHours()
const greeting = greetingHour < 12 ? 'Buenos días' : greetingHour < 19 ? 'Buenas tardes' : 'Buenas noches'
const firstName = computed(() => authStore.user?.firstName ?? '')

/** Mientras se inicializa el contexto o carga el dashboard se muestran esqueletos (sin avisos). */
const loading = computed(() => initializing.value || !ready.value || (Boolean(reportQuery.value) && isLoading.value))
const missingPeriod = computed(() => ready.value && !initializing.value && !activePeriod.value)

const periodLabel = computed(() => {
  if (dashboard.value?.selection?.current.label) return dashboard.value.selection.current.label
  if (dashboard.value?.periodLabel) return dashboard.value.periodLabel
  const p = activePeriod.value
  return p ? p.label || periodName(p.year, p.month) : ''
})
const asOfLabel = computed(() => (dashboard.value?.asOf ? `al ${formatContabilidadDate(dashboard.value.asOf)}` : undefined))

function kpi(key: string): ContabilidadDashboardKpiDTO | undefined {
  return dashboard.value?.kpis.find((k) => k.key === key)
}

function formatKpi(k: ContabilidadDashboardKpiDTO | undefined): string {
  if (!k) return '—'
  const n = Number(k.value)
  if (k.format === 'money') return formatPen(k.value)
  if (k.format === 'percent') return Number.isFinite(n) ? `${n.toLocaleString('es-PE', { maximumFractionDigits: 2 })}%` : k.value
  if (k.format === 'number')
    return Number.isFinite(n) ? n.toLocaleString('es-PE', { maximumFractionDigits: 2 }) : k.value
  return k.value
}

/** Con comparativo muestra el valor anterior; si no, el corte (saldos) o el detalle del backend. */
function kpiSubtitle(def: { key: string; balance?: boolean; subtitle?: string }): string | undefined {
  const k = kpi(def.key)
  if (k?.priorValue != null && dashboard.value?.selection?.prior) {
    return `Antes: ${formatKpi({ ...k, value: k.priorValue })}`
  }
  return def.balance ? asOfLabel.value : (k?.hint ?? def.subtitle)
}

const quickActions: QuickAction[] = [
  { id: 'asiento', label: 'Nuevo asiento', route: '/contabilidad/asientos/nuevo', icon: 'lucide:file-plus-2', primary: true },
  { id: 'diario', label: 'Libro diario', route: '/contabilidad/asientos/libro-diario', icon: 'lucide:book-open' },
  { id: 'venta', label: 'Comprobante de venta', route: '/contabilidad/ventas/facturas', icon: 'lucide:receipt' },
  { id: 'compra', label: 'Registrar compra', route: '/contabilidad/compras/facturas', icon: 'lucide:shopping-cart' },
  { id: 'tesoreria', label: 'Caja y bancos', route: '/contabilidad/tesoreria/bancos', icon: 'lucide:landmark' },
  { id: 'cierre', label: 'Cierre de periodo', route: '/contabilidad/cierre-mensual', icon: 'lucide:lock' },
  { id: 'balance', label: 'Balance general', route: '/contabilidad/reportes/balance-general', icon: 'lucide:scale' },
]

const toneBorder = (tone: string) => {
  if (tone === 'success') return 'border-l-success-500'
  if (tone === 'primary') return 'border-l-brand-500'
  return 'border-l-gray-200 dark:border-l-gray-800'
}
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      :title="firstName ? `${greeting}, ${firstName}` : greeting"
      :subtitle="periodLabel ? `Resumen contable de ${periodLabel}` : 'Resumen contable del periodo activo'"
      :help-items="HOME_HELP"
    >
      <template #actions>
        <p class="shrink-0 text-sm text-gray-400 dark:text-gray-500">
          {{ formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }}
        </p>
      </template>
    </PageHeader>

    <QuickActionsBar :actions="quickActions" />

    <BaseAlert v-if="missingPeriod && !initError" type="warning" title="Sin periodo activo">
      Elija o cree el periodo de trabajo en
      <RouterLink to="/contabilidad/periodos" class="font-medium underline">Periodos contables</RouterLink>
      para ver los indicadores.
    </BaseAlert>

    <BaseCard v-if="isError" class="block space-y-3">
      <p role="alert" class="text-sm text-gray-700 dark:text-gray-300">{{ getApiErrorMessage(error) }}</p>
      <BaseButton size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </BaseCard>

    <div v-if="!missingPeriod" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard
        v-for="def in DASHBOARD_KPIS"
        :key="def.key"
        compact
        :title="kpi(def.key)?.label ?? def.title"
        :value="formatKpi(kpi(def.key))"
        :subtitle="kpiSubtitle(def)"
        :help="def.help"
        :loading="loading"
      >
        <template #icon><AppIcon :icon="def.icon" :size="20" /></template>
      </StatsCard>
    </div>

    <FormSectionCard title="Actividad reciente" subtitle="Últimos asientos publicados del periodo">
      <ul v-if="dashboard?.recentActivity?.length" class="space-y-3">
        <li
          v-for="a in dashboard.recentActivity"
          :key="a.id"
          class="flex gap-3 rounded-lg border border-l-3 border-gray-200 p-3 dark:border-gray-800"
          :class="toneBorder(a.tone)"
        >
          <div class="min-w-0 flex-1">
            <p class="text-sm font-medium text-gray-800 dark:text-white/90">{{ a.title }}</p>
            <p class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">{{ a.detail }}</p>
          </div>
          <span class="shrink-0 self-start text-[11px] text-gray-400 dark:text-gray-500">
            {{ formatContabilidadDateTime(a.occurredAt) }}
          </span>
        </li>
      </ul>
      <p v-else-if="!loading" class="text-sm text-gray-400 dark:text-gray-500">Sin asientos publicados en este periodo.</p>
    </FormSectionCard>
  </div>
</template>
