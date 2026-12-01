import { contabilidadDocumentsRepositoryKey } from '../../application/ports/contabilidad-documents.port'
import { useService } from '@shared/presentation/di/services'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { computed, type Ref } from 'vue'
import {
  defaultDateInPeriod,
  periodLabel,
  periodOfDate,
  taxRateLabel,
  type DocumentTaxRate,
} from '../../domain/document-rules'
import { useContabilidadActivePeriodState } from './useContabilidadActivePeriod'
import { toCalendarDateString } from '@shared/utils/formatters'
import type {
  CancelDocumentBody,
  ExchangeRateNature,
  LinkedTaxDocumentKind,
  LinkedTaxInvoiceRef,
} from '../../domain/document.types'

/**
 * Lecturas de apoyo de los comprobantes (ventas, compras y tesorería): tasa IGV + IPM a la
 * fecha de emisión, tipo de cambio aplicable, siguiente número de la serie, asiento y
 * tributos vinculados. Claves bajo `contabilidad-documents`.
 */
export const contabilidadDocumentKeys = {
  root: ['contabilidad-documents'] as const,
  taxParams: (date: string) => [...contabilidadDocumentKeys.root, 'tax-params', date] as const,
  rate: (currency: string, date: string, nature: string) =>
    [...contabilidadDocumentKeys.root, 'fx', currency, date, nature] as const,
  series: (key: string) => [...contabilidadDocumentKeys.root, 'series', key] as const,
  seriesList: () => [...contabilidadDocumentKeys.root, 'series-list'] as const,
  journal: (id: string) => [...contabilidadDocumentKeys.root, 'journal', id] as const,
  linkedTaxes: (side: string, invoiceId: string) =>
    [...contabilidadDocumentKeys.root, 'linked-taxes', side, invoiceId] as const,
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Tasa IGV + IPM vigente a la fecha (GET contabilidad-taxes/tax-parameters?date=). */
export function useDocumentTaxRate(date: Ref<string>) {
  const repo = useService(contabilidadDocumentsRepositoryKey)
  const query = useQuery({
    queryKey: computed(() => contabilidadDocumentKeys.taxParams(date.value)),
    queryFn: () => repo.getTaxParameters(date.value),
    enabled: computed(() => ISO_DATE.test(date.value)),
    staleTime: 5 * 60_000,
  })
  const rate = computed<DocumentTaxRate | null>(() => {
    const igv = query.data.value?.params.igv
    return igv ? { igvPercent: Number(igv.igvPercent), ipmPercent: Number(igv.ipmPercent) } : null
  })
  const label = computed(() => (rate.value ? taxRateLabel(rate.value) : '—'))
  return { rate, label, query }
}

/** TC del día según la naturaleza (compra en ventas/cobros, venta en compras/pagos). */
export function useResolvedExchangeRate(
  currency: Ref<string>,
  date: Ref<string>,
  nature: ExchangeRateNature,
) {
  const repo = useService(contabilidadDocumentsRepositoryKey)
  const query = useQuery({
    queryKey: computed(() => contabilidadDocumentKeys.rate(currency.value, date.value, nature)),
    queryFn: () => repo.resolveExchangeRate(currency.value, date.value, nature),
    enabled: computed(() => !!currency.value && currency.value !== 'PEN' && ISO_DATE.test(date.value)),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const rate = computed(() => {
    const r = Number(query.data.value?.rate)
    return Number.isFinite(r) && r > 0 ? r : null
  })
  const hint = computed(() => {
    const d = query.data.value
    if (!d) return query.isError.value ? 'Sin tipo de cambio publicado: ingréselo.' : ''
    const side = d.side === 'BUY' ? 'compra' : 'venta'
    return d.isFallback ? `SBS ${side}: último publicado (${d.rateDate.split('-').reverse().join('/')})` : `SBS ${side} del día`
  })
  return { rate, hint, query }
}

/** Siguiente número de la serie configurada (null = sin serie automática). */
export function useSeriesPreview(seriesKey: Ref<string | null>) {
  const repo = useService(contabilidadDocumentsRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadDocumentKeys.series(seriesKey.value ?? '')),
    queryFn: () => repo.previewSeriesNumber(seriesKey.value!),
    enabled: computed(() => !!seriesKey.value),
    staleTime: 0,
    retry: false,
  })
}

export function useDocumentJournalEntry(id: Ref<string>) {
  const repo = useService(contabilidadDocumentsRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadDocumentKeys.journal(id.value)),
    queryFn: () => repo.getJournalEntry(id.value),
    enabled: computed(() => !!id.value),
    staleTime: 10_000,
  })
}

/** Series SUNAT configuradas (lista sin efectos; el número se reserva al registrar). */
export function useDocumentSeriesList() {
  const repo = useService(contabilidadDocumentsRepositoryKey)
  return useQuery({
    queryKey: contabilidadDocumentKeys.seriesList(),
    queryFn: () => repo.listDocumentSeries(),
    staleTime: 0,
  })
}

/** Detracciones / retenciones / percepciones del comprobante (filtradas en el servidor). */
export function useLinkedTaxDocuments(
  invoice: Ref<LinkedTaxInvoiceRef | null>,
  enabled: Ref<boolean>,
) {
  const repo = useService(contabilidadDocumentsRepositoryKey)
  const query = useQuery({
    queryKey: computed(() =>
      contabilidadDocumentKeys.linkedTaxes(invoice.value?.side ?? '', invoice.value?.id ?? ''),
    ),
    queryFn: () => repo.listLinkedTaxDocuments(invoice.value!),
    enabled: computed(() => enabled.value && !!invoice.value),
    staleTime: 10_000,
  })
  const rows = computed(() => query.data.value ?? [])
  return { rows, query }
}

const LINKED_TAX_LABEL: Record<LinkedTaxDocumentKind, string> = {
  DETRACCION: 'Detracción anulada',
  RETENTION: 'Retención anulada',
  PERCEPTION: 'Percepción anulada',
}

/** Anula una detracción / retención / percepción vinculada al comprobante. */
export function useCancelLinkedTaxDocument() {
  const repo = useService(contabilidadDocumentsRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { kind: LinkedTaxDocumentKind; id: string; body: CancelDocumentBody }) =>
      repo.cancelLinkedTaxDocument(args.kind, args.id, args.body),
    onSuccess: async (_data, args) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success(LINKED_TAX_LABEL[args.kind])
    },
    onError: (e) => void markapAlert.toast.error('No se pudo anular', getApiErrorMessage(e)),
  })
}

/**
 * Periodo contable de una fecha: el del año/mes de la fecha (entre los periodos cargados);
 * si no está cargado, el periodo activo. `error` si el periodo está cerrado o no existe.
 */
export function useDocumentPeriod(date: Ref<string>) {
  const { activePeriod, periods } = useContabilidadActivePeriodState()
  const period = computed(() => {
    if (!ISO_DATE.test(date.value)) return activePeriod.value
    return periodOfDate(periods.value, date.value) ?? (
      activePeriod.value && periodOfDate([activePeriod.value], date.value) ? activePeriod.value : null
    )
  })
  const error = computed(() => {
    if (!ISO_DATE.test(date.value)) return ''
    const p = period.value
    if (!p) return 'La fecha no pertenece a un periodo contable cargado. Cambie el año en la barra de contexto.'
    if (p.status !== 'OPEN') return `El periodo ${periodLabel(p.year, p.month)} está cerrado.`
    return ''
  })
  /** Fecha por defecto: hoy si cae en el periodo activo; si no, su último día. */
  const defaultDate = computed(() =>
    activePeriod.value
      ? defaultDateInPeriod(activePeriod.value.year, activePeriod.value.month, toCalendarDateString())
      : toCalendarDateString(),
  )
  return { period, periodId: computed(() => period.value?.id ?? ''), error, defaultDate, activePeriod }
}
