import { apiClient } from '@shared/infrastructure/http/api-client'
import { CONTABILIDAD_DOCUMENTS_APP_SLUG } from '../../domain/document.types'
import type {
  DocumentJournalEntryDTO,
  DocumentSeriesDTO,
  LinkedTaxDocumentDTO,
  LinkedTaxDocumentKind,
} from '../../domain/document.types'
import type { ContabilidadDocumentsRepository } from '../../domain/repositories/contabilidad-documents.repository'

function qs(extra?: object) {
  const u = new URLSearchParams()
  u.set('applicationSlug', CONTABILIDAD_DOCUMENTS_APP_SLUG)
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') u.set(k, String(v))
    })
  }
  return u.toString()
}

type Row = Record<string, unknown>
const str = (v: unknown) => (v === null || v === undefined ? null : String(v))

/** Une detracciones, retenciones y percepciones en una sola forma (lectura para el detalle). */
function toLinked(kind: LinkedTaxDocumentKind, r: Row): LinkedTaxDocumentDTO {
  return {
    id: String(r.id),
    kind,
    direction: String(r.direction ?? ''),
    date: String(r.operationDate ?? r.issueDate ?? r.createdAt ?? ''),
    reference: str(r.certificateNumber ?? r.fullDocument ?? r.invoiceFullNumber),
    ratePercent: String(r.ratePercent ?? '0'),
    amount: String(r.amount ?? '0'),
    status: String(r.status ?? ''),
    salesInvoiceId: str(r.salesInvoiceId),
    purchaseInvoiceId: str(r.purchaseInvoiceId),
    cancelReason: str(r.cancelReason),
  }
}

const CANCEL_PATH: Record<LinkedTaxDocumentKind, string> = {
  DETRACCION: 'detracciones',
  RETENTION: 'retentions',
  PERCEPTION: 'perceptions',
}

export const contabilidadDocumentsApiRepository: ContabilidadDocumentsRepository = {
  getTaxParameters: (date) =>
    apiClient.get(`/contabilidad-taxes/tax-parameters?${qs({ date })}`).then((r) => r.data),

  resolveExchangeRate: (currencyCode, date, nature) =>
    apiClient
      .get(`/contabilidad-extensions/exchange-rates/resolve?${qs({ currencyCode, date, nature })}`)
      .then((r) => r.data),

  listDocumentSeries: () =>
    apiClient
      .get<{ series: DocumentSeriesDTO[] }>(`/contabilidad-config/document-series?${qs()}`)
      .then((r) => r.data.series),

  previewSeriesNumber: (seriesKey) =>
    apiClient
      .get(`/contabilidad-config/document-series/${seriesKey}/preview?${qs()}`)
      .then((r) => r.data),

  getJournalEntry: (id) =>
    apiClient
      .get<{ entry: DocumentJournalEntryDTO }>(`/contabilidad-journal-entries/${id}?${qs()}`)
      .then((r) => r.data.entry),

  /** Filtra en el servidor por comprobante; `status=ALL` incluye las anuladas. */
  listLinkedTaxDocuments: async (invoice) => {
    const filter =
      invoice.side === 'SALES' ? { salesInvoiceId: invoice.id } : { purchaseInvoiceId: invoice.id }
    const [d, r, p] = await Promise.all([
      apiClient.get<{ detracciones?: Row[] }>(`/contabilidad-taxes/detracciones?${qs(filter)}`),
      apiClient.get<{ retentions?: Row[] }>(`/contabilidad-taxes/retentions?${qs({ ...filter, status: 'ALL' })}`),
      apiClient.get<{ perceptions?: Row[] }>(`/contabilidad-taxes/perceptions?${qs({ ...filter, status: 'ALL' })}`),
    ])
    return [
      ...(d.data.detracciones ?? []).map((x) => toLinked('DETRACCION', x)),
      ...(r.data.retentions ?? []).map((x) => toLinked('RETENTION', x)),
      ...(p.data.perceptions ?? []).map((x) => toLinked('PERCEPTION', x)),
    ]
  },

  cancelLinkedTaxDocument: (kind, id, body) =>
    apiClient
      .post(`/contabilidad-taxes/${CANCEL_PATH[kind]}/${id}/cancel?${qs()}`, body)
      .then((r) => r.data),
}
