<script setup lang="ts">
import ReportPeriodPicker from '@shared/presentation/components/reports/ReportPeriodPicker.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { REPORT_COMPARE_OPTIONS, REPORT_TOOLBAR_HELP } from '../../domain/report-labels'
import type { FinancialExportFormat } from '../../domain/financial-export.types'
import type { FinancialReportFilters } from '../composables/useFinancialReportFilters'
/**
 * Barra común de los reportes financieros: periodo (selector compartido de Reportes),
 * comparativo, empresa (solo si hay más de un RUC) y exportación Excel / PDF del backend.
 * El slot por defecto agrega filtros propios del reporte (p. ej. centro de costo).
 */
const props = withDefaults(
  defineProps<{
    filters: FinancialReportFilters
    /** Formato que se está exportando (muestra el spinner) */
    exporting?: FinancialExportFormat | null
    canExport?: boolean
    /** Oculta el comparativo (p. ej. balance de comprobación) */
    hideCompare?: boolean
    /** Solo Excel (reportes sin PDF) */
    excelOnly?: boolean
  }>(),
  { exporting: null, canExport: true, hideCompare: false, excelOnly: false },
)
const emit = defineEmits<{ export: [format: FinancialExportFormat] }>()

const f = props.filters
</script>

<template>
  <div
    class="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 sm:p-4 lg:flex-row lg:flex-wrap lg:items-end dark:border-gray-800 dark:bg-white/3"
  >
    <div class="flex min-w-0 items-end gap-2">
      <ReportPeriodPicker
        v-model:mode="f.mode.value"
        v-model:year="f.year.value"
        v-model:month="f.month.value"
        v-model:start-date="f.startDate.value"
        v-model:end-date="f.endDate.value"
        :year-options="f.yearOptions"
        :month-options="f.monthOptions"
      />
      <span class="mb-3 inline-flex">
        <HelpTooltip title="¿Cómo se elige el periodo?" :items="REPORT_TOOLBAR_HELP" align="start" />
      </span>
    </div>
    <div class="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-end">
      <FormSelect
        v-if="!hideCompare"
        v-model="f.compare.value"
        :options="REPORT_COMPARE_OPTIONS"
        class="sm:w-64"
      />
      <FormSelect
        v-if="f.showEntitySelector.value"
        :model-value="f.activeLegalEntityId.value ?? ''"
        :options="f.entityOptions.value"
        class="sm:w-72"
        @update:model-value="f.selectEntity"
      />
      <slot />
    </div>
    <div class="flex gap-2 lg:ml-auto">
      <BaseButton
        variant="outline"
        size="sm"
        class="flex-1 sm:flex-none"
        :disabled="!canExport || Boolean(exporting)"
        :loading="exporting === 'excel'"
        @click="emit('export', 'excel')"
      >
        <ExcelIcon class="h-4 w-4" />
        Excel
      </BaseButton>
      <BaseButton
        v-if="!excelOnly"
        variant="outline"
        size="sm"
        icon="lucide:file-text"
        class="flex-1 sm:flex-none"
        :disabled="!canExport || Boolean(exporting)"
        :loading="exporting === 'pdf'"
        @click="emit('export', 'pdf')"
      >
        PDF
      </BaseButton>
    </div>
  </div>
</template>
