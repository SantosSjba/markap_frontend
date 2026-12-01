import { computed, ref, watch } from 'vue'
import { useReportPeriod } from '@shared/presentation/components/reports/report-period'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useContabilidadContext } from '../../../../presentation/composables/useContabilidadContext'
import { useContabilidadPeriodsList } from '../../../periodos/presentation/composables/useContabilidadPeriods'
import type { FinancialReportCompare, FinancialReportQuery } from '../../domain/financial.types'
import { resolveReportWindow, type ReportPickerMode } from '../../domain/report-format'

/**
 * Selección común de los reportes financieros (periodo, comparativo y empresa).
 * El estado es compartido: al pasar del balance al estado de resultados se conserva.
 * El periodo usa el selector compartido de Reportes (ReportPeriodPicker):
 * «Por mes» = el mes, «Por año» = acumulado (YTD), rango de fechas o todo.
 */

let shared: ReturnType<typeof createState> | null = null

function createState() {
  const picker = useReportPeriod()
  picker.mode.value = 'month'
  const compare = ref<FinancialReportCompare>('PRIOR_PERIOD')
  const syncedPeriodId = ref<string | null>(null)
  return { ...picker, compare, syncedPeriodId }
}

function state() {
  shared ??= createState()
  return shared
}

export function useFinancialReportFilters() {
  const s = state()
  const ctx = useContabilidadContext()
  const { activePeriod, activeLegalEntityId, entities, entityOptions, activeEntity } = ctx

  // El mes del selector sigue al periodo activo de la barra de contexto.
  watch(
    () => activePeriod.value?.id,
    (id) => {
      const p = activePeriod.value
      if (!id || !p || s.syncedPeriodId.value === id) return
      s.syncedPeriodId.value = id
      s.year.value = p.year
      s.month.value = p.month
    },
    { immediate: true },
  )

  const reference = computed(() => ({
    year: activePeriod.value?.year ?? new Date().getFullYear(),
    month: activePeriod.value?.month ?? new Date().getMonth() + 1,
  }))

  const reportWindow = computed(() =>
    resolveReportWindow(
      s.mode.value as ReportPickerMode,
      {
        year: Number(s.year.value),
        month: Number(s.month.value),
        startDate: s.startDate.value,
        endDate: s.endDate.value,
      },
      reference.value,
      toCalendarDateString(),
    ),
  )

  // Periodo contable del mes ancla (PERIOD / YTD) de la empresa activa.
  const anchorYear = computed(() => reportWindow.value.year)
  const { data: periodsData, isLoading: periodsLoading } = useContabilidadPeriodsList(anchorYear)
  const anchorPeriod = computed(() =>
    (periodsData.value?.periods ?? []).find(
      (p) => p.year === reportWindow.value.year && p.month === reportWindow.value.month,
    ),
  )

  /** El periodo elegido no existe en el calendario contable de la empresa */
  const missingPeriod = computed(
    () =>
      reportWindow.value.scope !== 'RANGE' &&
      !periodsLoading.value &&
      Boolean(periodsData.value) &&
      !anchorPeriod.value,
  )

  const query = computed<FinancialReportQuery | null>(() => {
    const legalEntityId = activeLegalEntityId.value
    if (!legalEntityId) return null
    const w = reportWindow.value
    if (w.scope === 'RANGE') {
      return {
        scope: 'RANGE',
        compare: s.compare.value,
        legalEntityId,
        dateFrom: w.dateFrom,
        dateTo: w.dateTo,
      }
    }
    if (!anchorPeriod.value) return null
    return { scope: w.scope, compare: s.compare.value, legalEntityId, periodId: anchorPeriod.value.id }
  })

  const showEntitySelector = computed(() => entities.value.length > 1)

  async function selectEntity(id: string | number) {
    const entity = entities.value.find((e) => e.id === String(id))
    if (entity && entity.id !== activeLegalEntityId.value) await ctx.setActiveLegalEntity(entity)
  }

  return {
    mode: s.mode,
    year: s.year,
    month: s.month,
    startDate: s.startDate,
    endDate: s.endDate,
    yearOptions: s.yearOptions,
    monthOptions: s.monthOptions,
    compare: s.compare,
    query,
    reportWindow,
    missingPeriod,
    anchorPeriod,
    /** Periodos contables del año ancla (para gráficos mensuales) */
    yearPeriods: computed(() => periodsData.value?.periods ?? []),
    activePeriod,
    activeLegalEntityId,
    activeEntity,
    entityOptions,
    showEntitySelector,
    selectEntity,
  }
}

export type FinancialReportFilters = ReturnType<typeof useFinancialReportFilters>
