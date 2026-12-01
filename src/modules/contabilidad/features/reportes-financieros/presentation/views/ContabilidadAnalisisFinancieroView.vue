<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import FinancialReportToolbar from '../components/FinancialReportToolbar.vue'
import { useFinancialReportFilters } from '../composables/useFinancialReportFilters'
import { useContabilidadFinancialAnalysis } from '../composables/useContabilidadReports'
import { useContabilidadFinancialExport } from '../composables/useContabilidadFinancialExport'
import type { FinancialExportFormat } from '../../domain/financial-export.types'
import type { FinancialRatioDTO } from '../../domain/reports.types'
import { RATIO_GROUPS } from '../../domain/report-labels'
import { formatRatioValue, selectionSubtitle } from '../../domain/report-format'

const filters = useFinancialReportFilters()
const { query } = filters
const { data, isLoading, isFetching, isError, error, refetch } = useContabilidadFinancialAnalysis(query)
const { exportReport, exportingFormat } = useContabilidadFinancialExport()

const subtitle = computed(() =>
  selectionSubtitle(data.value?.selection, {
    entityName: filters.showEntitySelector.value ? data.value?.selection.legalName : undefined,
  }),
)

const RATIO_ICONS: Record<string, string> = {
  liquidez: 'lucide:droplets',
  gestion: 'lucide:refresh-cw',
  solvencia: 'lucide:shield',
  rentabilidad: 'lucide:percent',
  otros: 'lucide:activity',
}

const groups = computed(() => {
  const ratios = data.value?.ratios ?? []
  const used = new Set<string>()
  const out = RATIO_GROUPS.map((g) => {
    const items = g.keys
      .map((k) => ratios.find((r) => r.key === k))
      .filter((r): r is FinancialRatioDTO => Boolean(r))
    items.forEach((r) => used.add(r.key))
    return { id: g.id, label: g.label, help: g.help, items }
  })
  const rest = ratios.filter((r) => !used.has(r.key))
  if (rest.length) out.push({ id: 'otros', label: 'Otros indicadores', help: 'Indicadores adicionales.', items: rest })
  return out.filter((g) => g.items.length)
})

const hasAnyValue = computed(() => (data.value?.ratios ?? []).some((r) => r.value != null && r.value !== ''))

function ratioHelp(r: FinancialRatioDTO) {
  return [r.description, r.formula ? `Fórmula: ${r.formula}.` : ''].filter(Boolean).join(' ')
}
function priorText(r: FinancialRatioDTO) {
  if (!data.value?.selection.prior || r.priorValue == null) return undefined
  return `antes ${formatRatioValue(r.unit, r.priorValue)}`
}

function onExport(fmt: FinancialExportFormat) {
  if (!query.value) return
  void exportReport({ kind: 'financial-analysis', format: fmt, query: query.value })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:line-chart"
      title="Análisis financiero"
      :subtitle="subtitle || 'Ratios de liquidez, gestión, solvencia y rentabilidad'"
      help="Cada indicador se calcula con los saldos del balance a la fecha de corte y el resultado del periodo elegido. Pase el puntero por el «?» de cada tarjeta para ver la fórmula."
    />

    <FinancialReportToolbar :filters="filters" :exporting="exportingFormat" :can-export="Boolean(data)" @export="onExport" />

    <BaseAlert v-if="filters.missingPeriod.value" type="warning">
      El periodo elegido no existe en el calendario contable de la empresa. Créelo en Periodos o elija otro mes.
    </BaseAlert>

    <LoadingState v-if="isLoading" />

    <BaseAlert v-else-if="isError" type="error" title="No se pudo cargar el análisis">
      {{ getApiErrorMessage(error) }}
      <BaseButton variant="link" size="sm" @click="refetch()">Reintentar</BaseButton>
    </BaseAlert>

    <template v-else-if="data">
      <BaseAlert v-if="!hasAnyValue" type="info">
        Sin saldos ni movimientos registrados en el periodo: los indicadores aparecerán cuando haya asientos.
      </BaseAlert>

      <div class="space-y-5" :class="{ 'opacity-60': isFetching }">
        <FormSectionCard v-for="group in groups" :key="group.id" :title="group.label" :help="group.help">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <StatsCard
              v-for="ratio in group.items"
              :key="ratio.key"
              compact
              :title="ratio.label"
              :help="ratioHelp(ratio)"
              :value="formatRatioValue(ratio.unit, ratio.value)"
              :subtitle="priorText(ratio)"
            >
              <template #icon><AppIcon :icon="RATIO_ICONS[group.id] ?? 'lucide:activity'" :size="20" /></template>
            </StatsCard>
          </div>
        </FormSectionCard>
      </div>
    </template>
  </div>
</template>
