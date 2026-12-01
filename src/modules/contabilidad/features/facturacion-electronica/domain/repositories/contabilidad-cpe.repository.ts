import type {
  ContabilidadCpeEmitResultDTO,
  CpeConnectionTestResult,
  TestCpeProviderConfigBody,
  ContabilidadCpeProviderConfigResponse,
  CpeSalesNoteLookupDTO,
  CpeVoidCandidateDTO,
  UpsertCpeProviderConfigBody,
} from '../cpe.types'

export interface ContabilidadCpeRepository {
  getProviderConfig(): Promise<ContabilidadCpeProviderConfigResponse>
  saveProviderConfig(body: UpsertCpeProviderConfigBody): Promise<ContabilidadCpeProviderConfigResponse>
  /** «Probar conexión» con lo guardado o con los datos del formulario (token vacío = el guardado). */
  testProviderConfig(body: TestCpeProviderConfigBody): Promise<CpeConnectionTestResult>
  /** «Consultar estado» de un envío pendiente en el OSE/PSE. */
  refreshDocumentStatus(logId: string): Promise<ContabilidadCpeEmitResultDTO>
  emitSalesInvoice(invoiceId: string): Promise<ContabilidadCpeEmitResultDTO>
  /** Nota de crédito (07) o débito (08) de venta; `reasonCode` del catálogo 09 / 10. */
  emitSalesNote(
    kind: 'CREDIT' | 'DEBIT',
    noteId: string,
    reasonCode?: string | null,
  ): Promise<ContabilidadCpeEmitResultDTO>
  /** Resumen diario de las boletas de una fecha (plazo 7 días). */
  sendDailySummary(issueDate: string): Promise<ContabilidadCpeEmitResultDTO>
  /** Comunicación de baja de facturas (plazo 7 días; después, nota de crédito). */
  voidInvoices(invoiceIds: string[], reason: string): Promise<ContabilidadCpeEmitResultDTO>
  downloadArtifact(logId: string, kind: 'xml' | 'cdr'): Promise<void>

  listSalesNotes(kind: 'CREDIT' | 'DEBIT', periodId?: string): Promise<CpeSalesNoteLookupDTO[]>
  listVoidCandidates(periodId?: string, includeBoletas?: boolean): Promise<CpeVoidCandidateDTO[]>
}
