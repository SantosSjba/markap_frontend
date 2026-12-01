import type {
  CancelDocumentBody,
  ContabilidadTaxParametersResponse,
  DocumentJournalEntryDTO,
  DocumentSeriesDTO,
  ExchangeRateNature,
  LinkedTaxDocumentDTO,
  LinkedTaxDocumentKind,
  LinkedTaxInvoiceRef,
  ResolvedExchangeRateDTO,
} from '../document.types'

/** Lecturas y acciones comunes de los comprobantes (ventas, compras y tesorería). */
export interface ContabilidadDocumentsRepository {
  /** IGV/IPM vigentes a la fecha de emisión (Ley 32387). */
  getTaxParameters(date: string): Promise<ContabilidadTaxParametersResponse>
  /** TC aplicable (compra o venta según la naturaleza; último publicado si no hay del día). */
  resolveExchangeRate(currencyCode: string, date: string, nature: ExchangeRateNature): Promise<ResolvedExchangeRateDTO>
  /** Series SUNAT configuradas con su siguiente número (sin reservarlo). */
  listDocumentSeries(): Promise<DocumentSeriesDTO[]>
  /** Siguiente número de una serie («F001-00000012»). */
  previewSeriesNumber(seriesKey: string): Promise<{ number: string }>
  /** Asiento del documento (solo lectura). */
  getJournalEntry(id: string): Promise<DocumentJournalEntryDTO>
  /** Detracciones, retenciones y percepciones del comprobante (incluye anuladas). */
  listLinkedTaxDocuments(invoice: LinkedTaxInvoiceRef): Promise<LinkedTaxDocumentDTO[]>
  /** Anula una detracción, retención o percepción (revierte su asiento y restituye el saldo). */
  cancelLinkedTaxDocument(kind: LinkedTaxDocumentKind, id: string, body: CancelDocumentBody): Promise<unknown>
}
