<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ReportPeriodPicker from '@shared/presentation/components/reports/ReportPeriodPicker.vue'
import { useReportPeriod } from '@shared/presentation/components/reports/report-period'
import ProduccionCurrencyStatsCard from '../../../../presentation/components/ProduccionCurrencyStatsCard.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionReport } from '../composables/useProduccionReportes'
import { MAX_REPORT_YEARS, pct, toReportRange } from '../utils/produccion-report'
import VentasReportTab from '../components/VentasReportTab.vue'
import ProduccionReportTab from '../components/ProduccionReportTab.vue'
import RentabilidadReportTab from '../components/RentabilidadReportTab.vue'
import CobranzasReportTab from '../components/CobranzasReportTab.vue'
import AlmacenReportTab from '../components/AlmacenReportTab.vue'
import ComprasReportTab from '../components/ComprasReportTab.vue'
/**
 * Reportes de Producción (patrón Ventas): un periodo común y una pestaña por reporte.
 * Cada monto va en su moneda; la rentabilidad se expresa en la moneda base.
 */
const route = useRoute()
const router = useRouter()
const { format, baseCurrency } = useProduccionMoney()

const reportTabs = [
  { id: 'ventas', label: 'Ventas', icon: 'lucide:trending-up' },
  { id: 'produccion', label: 'Producción', icon: 'lucide:factory' },
  { id: 'rentabilidad', label: 'Rentabilidad', icon: 'lucide:percent' },
  { id: 'cobranzas', label: 'Cobranzas', icon: 'lucide:wallet' },
  { id: 'almacen', label: 'Almacén', icon: 'lucide:warehouse' },
  { id: 'compras', label: 'Compras', icon: 'lucide:truck' },
] as const
type ReportTab = (typeof reportTabs)[number]['id']

const activeTab = computed<ReportTab>({
  get() {
    const tab = route.query.tab
    return reportTabs.some((t) => t.id === tab) ? (tab as ReportTab) : 'ventas'
  },
  set(tab) {
    void router.replace({ query: { ...route.query, tab } })
  },
})

const { mode, year, month, startDate, endDate, yearOptions, monthOptions, params, label: periodLabel } = useReportPeriod()
const range = computed(() => toReportRange(params.value))
/** «Todo» se recorta a los últimos 5 años (límite del backend): el texto lo dice */
const isCapped = computed(() => range.value.from !== params.value.startDate)
const label = computed(() =>
  mode.value === 'all' ? `Últimos ${MAX_REPORT_YEARS} años` : isCapped.value ? `${range.value.from} a ${range.value.to}` : periodLabel.value,
)

// Resumen del periodo (mismas consultas que las pestañas: se comparten en caché)
const salesQuery = useProduccionReport('sales', range)
const productionQuery = useProduccionReport('production', range)
const profitabilityQuery = useProduccionReport('profitability', range)
const collectionsQuery = useProduccionReport('collections', range)

const profitTotals = computed(() => profitabilityQuery.data.value?.totals)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Reportes"
      subtitle="Ventas, taller, rentabilidad, cobranzas, almacén y compras en cada moneda"
      icon="lucide:bar-chart-3"
    >
      <template #actions>
        <ReportPeriodPicker
          v-model:mode="mode"
          v-model:year="year"
          v-model:month="month"
          v-model:start-date="startDate"
          v-model:end-date="endDate"
          :year-options="yearOptions"
          :month-options="monthOptions"
        />
      </template>
    </PageHeader>

    <p v-if="isCapped" class="-mt-3 text-xs text-gray-500 dark:text-gray-400">
      Los reportes abarcan como máximo {{ MAX_REPORT_YEARS }} años: se muestran los últimos {{ MAX_REPORT_YEARS }} años
      ({{ range.from }} a {{ range.to }}).
    </p>

    <!-- Resumen del periodo -->
    <div class="-mb-3 flex items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
      Resumen del periodo
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <ProduccionCurrencyStatsCard
        title="Ventas aceptadas"
        help="Cotizaciones aceptadas en el periodo, sin IGV, en su moneda."
        :amounts="salesQuery.data.value?.accepted.byCurrency ?? []"
        :subtitle="`${salesQuery.data.value?.accepted.count ?? 0} cotizaciones · sin IGV`"
        :loading="salesQuery.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:handshake" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
      <StatsCard
        compact
        title="OT terminadas"
        help="Órdenes de trabajo completadas en el periodo y cuántas a tiempo."
        :value="String(productionQuery.data.value?.completedCount ?? 0)"
        :subtitle="`${pct(productionQuery.data.value?.onTime.percent)} a tiempo`"
        :loading="productionQuery.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:clipboard-check" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Utilidad real"
        help="Ingresos sin IGV − costo real de los pedidos listos o entregados en el periodo, en moneda base."
        :value="format(profitTotals?.realProfit ?? 0, baseCurrency)"
        :subtitle="`margen ${pct(profitTotals?.marginPercent)} · ${profitTotals?.ordersCount ?? 0} pedidos`"
        :loading="profitabilityQuery.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:piggy-bank" :size="20" /></template>
      </StatsCard>
      <ProduccionCurrencyStatsCard
        title="Por cobrar"
        help="Saldo pendiente hoy de los pedidos no cancelados, con IGV. No depende del periodo."
        :amounts="collectionsQuery.data.value?.pending.byCurrency ?? []"
        :subtitle="`${collectionsQuery.data.value?.pending.ordersCount ?? 0} pedidos · a hoy`"
        :loading="collectionsQuery.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
    </div>

    <BaseTabs v-model="activeTab" :tabs="reportTabs" />

    <BaseCard class="block">
      <VentasReportTab v-if="activeTab === 'ventas'" :range="range" :params="params" :period-label="label" />
      <ProduccionReportTab v-else-if="activeTab === 'produccion'" :range="range" :params="params" :period-label="label" />
      <RentabilidadReportTab v-else-if="activeTab === 'rentabilidad'" :range="range" :period-label="label" />
      <CobranzasReportTab v-else-if="activeTab === 'cobranzas'" :range="range" :period-label="label" />
      <AlmacenReportTab v-else-if="activeTab === 'almacen'" :range="range" :period-label="label" />
      <ComprasReportTab v-else :range="range" :period-label="label" />
    </BaseCard>
  </div>
</template>
