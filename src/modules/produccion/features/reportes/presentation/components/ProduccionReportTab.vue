<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import MonthlyBarChart from '@shared/presentation/components/reports/MonthlyBarChart.vue'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import {
  barItems,
  periodKeys,
  periodName,
  type ReportPeriodParams,
} from '@shared/presentation/components/reports/report-period'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate } from '@shared/utils/formatters'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import type { ProduccionOverdueWorkOrder, ProduccionProductionReport, ProduccionReportRange } from '../../domain/reportes.types'
import { useProduccionReport } from '../composables/useProduccionReportes'
import { pct, reportFileName, valueByPeriod } from '../utils/produccion-report'
/**
 * Producción (taller): OT terminadas por mes, tiempo promedio por etapa, cumplimiento de
 * plazos y OT atrasadas hoy.
 */
const props = defineProps<{ range: ProduccionReportRange; params: ReportPeriodParams; periodLabel: string }>()
const router = useRouter()

const query = useProduccionReport('production', computed(() => props.range))
const data = computed<ProduccionProductionReport | undefined>(() => query.data.value)

const unit = computed(() => (props.params.granularity === 'year' ? 'año' : 'mes'))
const keys = computed(() => periodKeys(props.params, (data.value?.completedByMonth ?? []).map((m) => m.month)))
const chartItems = computed(() =>
  barItems(
    keys.value,
    (k) => valueByPeriod(data.value?.completedByMonth, k, (m) => m.count),
    (k, v) => `${periodName(k)}: ${v} ${v === 1 ? 'OT terminada' : 'OT terminadas'}`,
  ),
)

const days = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n * 10) / 10} días`)
const stages = computed(() => data.value?.avgDaysByStage ?? [])
const maxStageDays = computed(() => Math.max(1, ...stages.value.map((s) => s.avgDays)))

const overdueColumns = [
  { key: 'code', label: 'OT', sortable: true, sortAccessor: (r: unknown) => (r as ProduccionOverdueWorkOrder).code },
  { key: 'client', label: 'Cliente / pedido' },
  { key: 'stage', label: 'Etapa' },
  { key: 'dueDay', label: 'Vencía', help: 'Fecha comprometida de la OT.', sortable: true, sortAccessor: (r: unknown) => (r as ProduccionOverdueWorkOrder).dueDay ?? '' },
  { key: 'daysLate', label: 'Atraso', help: 'Días que pasaron desde la fecha comprometida hasta hoy.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as ProduccionOverdueWorkOrder).daysLate },
]
function goWorkOrder(id: string) {
  void router.push({ name: 'produccion-ot-detalle', params: { id } })
}

const { isExporting, exportToExcel } = useExcelExport()
async function exportExcel() {
  const d = data.value
  if (!d) return
  await exportToExcel({
    fileName: reportFileName('produccion', props.periodLabel),
    sheetName: 'OT terminadas',
    columns: [
      { header: 'Mes', key: 'month', width: 16 },
      { header: 'OT terminadas', key: 'count', width: 14 },
    ],
    rows: d.completedByMonth.map((m) => ({ month: periodName(m.month), count: m.count })),
    additionalSheets: [
      {
        sheetName: 'Tiempo por etapa',
        columns: [
          { header: 'Etapa', key: 'label', width: 24 },
          { header: 'Días promedio', key: 'avgDays', width: 14 },
          { header: 'Etapas terminadas', key: 'count', width: 16 },
        ],
        rows: d.avgDaysByStage.map((s) => ({ label: s.label, avgDays: s.avgDays, count: s.count })),
      },
      {
        sheetName: 'OT atrasadas',
        columns: [
          { header: 'OT', key: 'code', width: 14 },
          { header: 'Cliente', key: 'client', width: 28 },
          { header: 'Pedido', key: 'order', width: 14 },
          { header: 'Etapa', key: 'stage', width: 20 },
          { header: 'Avance (%)', key: 'progress', width: 11 },
          { header: 'Vencía', key: 'due', width: 12 },
          { header: 'Días de atraso', key: 'daysLate', width: 14 },
        ],
        rows: d.overdue.items.map((o) => ({
          code: o.code,
          client: o.clientName ?? '',
          order: o.orderCode ?? '',
          stage: o.stageLabel ?? '',
          progress: o.progressPercent,
          due: o.dueDay ? formatShortDate(o.dueDay) : '',
          daysLate: o.daysLate,
        })),
      },
    ],
  })
}
</script>

<template>
  <div class="space-y-5">
    <ReportSectionHeader
      title="Producción"
      :subtitle="`OT terminadas, tiempos y atrasos · ${periodLabel}`"
      icon="lucide:factory"
      :exporting="isExporting"
      @export="exportExcel"
    >
    </ReportSectionHeader>

    <p v-if="query.isError.value" class="text-sm text-error-500">{{ getApiErrorMessage(query.error.value) }}</p>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="OT terminadas" help="Órdenes de trabajo completadas en el periodo." :value="String(data?.completedCount ?? 0)" subtitle="en el periodo" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:clipboard-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Tiempo de fabricación" help="Días promedio entre el inicio y el fin de cada OT terminada." :value="days(data?.avgLeadDays)" subtitle="promedio inicio → fin" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:timer" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="A tiempo"
        help="OT terminadas hasta su fecha comprometida, entre las que tienen fecha."
        :value="pct(data?.onTime.percent)"
        :subtitle="`${data?.onTime.onTime ?? 0} de ${data?.onTime.withDueDate ?? 0} con fecha`"
        :loading="query.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:calendar-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Atrasadas hoy" help="OT abiertas cuya fecha comprometida ya pasó. Es una foto de hoy, no depende del periodo." :value="String(data?.overdue.count ?? 0)" subtitle="OT abiertas vencidas" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:triangle-alert" :size="20" /></template>
      </StatsCard>
    </div>

    <div class="grid gap-5 xl:grid-cols-5">
      <MonthlyBarChart
        class="xl:col-span-3"
        :title="`OT terminadas por ${unit}`"
        :items="chartItems"
        :loading="query.isPending.value"
        :format-value="(v) => String(v)"
        integer
        empty-text="Sin OT terminadas en el periodo"
      />
      <FormSectionCard class="xl:col-span-2" title="Tiempo promedio por etapa" subtitle="Etapas terminadas en el periodo" dense>
        <div v-if="query.isPending.value" class="h-40 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
        <div v-else-if="stages.length" class="space-y-3">
          <div v-for="s in stages" :key="s.stageKey">
            <div class="mb-1 flex justify-between text-sm">
              <span class="text-gray-700 dark:text-gray-300">{{ s.label }}</span>
              <span class="tabular-nums text-gray-800 dark:text-white/90">{{ days(s.avgDays) }} <span class="text-xs text-gray-400">({{ s.count }})</span></span>
            </div>
            <div class="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
              <div class="h-full rounded-full bg-brand-500" :style="{ width: `${(s.avgDays / maxStageDays) * 100}%` }" />
            </div>
          </div>
        </div>
        <p v-else class="py-6 text-center text-sm text-gray-400 dark:text-gray-500">Sin etapas terminadas en el periodo.</p>
      </FormSectionCard>
    </div>

    <div>
      <h3 class="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
        OT atrasadas
        <HelpTooltip text="OT todavía abiertas cuya fecha comprometida ya pasó. Se calcula a hoy." :size="13" width="w-64" align="start" />
        <Badge v-if="data?.overdue.count" variant="error">{{ data.overdue.count }}</Badge>
      </h3>
      <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
        <DataTable :columns="overdueColumns" :data="data?.overdue.items ?? []" :loading="query.isFetching.value" empty-text="No hay OT atrasadas.">
          <template #row="{ row }">
            <td class="py-3 px-4 text-sm">
              <button type="button" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" @click="goWorkOrder((row as ProduccionOverdueWorkOrder).id)">
                {{ (row as ProduccionOverdueWorkOrder).code }}
              </button>
              <span class="ml-2"><ProduccionStatusBadge kind="workOrder" :status="(row as ProduccionOverdueWorkOrder).status" /></span>
            </td>
            <td class="py-3 px-4 text-sm">
              <span class="block text-gray-800 dark:text-white/90">{{ (row as ProduccionOverdueWorkOrder).clientName ?? 'Stock' }}</span>
              <span v-if="(row as ProduccionOverdueWorkOrder).orderCode" class="text-xs text-gray-500 dark:text-gray-400">{{ (row as ProduccionOverdueWorkOrder).orderCode }}</span>
            </td>
            <td class="py-3 px-4 text-sm min-w-[140px]">
              <span class="block text-gray-700 dark:text-gray-300">{{ (row as ProduccionOverdueWorkOrder).stageLabel ?? 'Sin iniciar' }}</span>
              <div class="mt-1 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
                <div class="h-full rounded-full bg-brand-500" :style="{ width: `${(row as ProduccionOverdueWorkOrder).progressPercent}%` }" />
              </div>
            </td>
            <td class="py-3 px-4 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">
              {{ (row as ProduccionOverdueWorkOrder).dueDay ? formatShortDate((row as ProduccionOverdueWorkOrder).dueDay!) : '—' }}
            </td>
            <td class="py-3 px-4 text-sm text-right">
              <Badge variant="error">{{ (row as ProduccionOverdueWorkOrder).daysLate }} días</Badge>
            </td>
          </template>
        </DataTable>
      </div>
    </div>
  </div>
</template>
