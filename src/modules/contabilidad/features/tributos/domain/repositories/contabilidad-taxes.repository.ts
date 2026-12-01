import type {
  CancelWithholdingBody,
  ContabilidadDetraccionDTO,
  ContabilidadDetraccionRatesResponse,
  ContabilidadDetraccionesResponse,
  ContabilidadPdt621ExportDTO,
  ContabilidadPerceptionDTO,
  ContabilidadPerceptionsResponse,
  ContabilidadRetentionDTO,
  ContabilidadRetentionsResponse,
  ContabilidadTaxDashboardDTO,
  ContabilidadTaxParametersResponse,
  CreateDetraccionBody,
  CreatePerceptionBody,
  CreateRetentionBody,
  PayDetraccionBody,
  TaxInvoiceLookupDTO,
  TaxPaymentSourceDTO,
  WithholdingKind,
} from '../taxes.types'

export interface ContabilidadTaxesRepository {
  getDashboard(periodId?: string): Promise<ContabilidadTaxDashboardDTO>
  getTaxParameters(date?: string): Promise<ContabilidadTaxParametersResponse>
  exportPdt621(periodId: string): Promise<ContabilidadPdt621ExportDTO>

  /** Tasas SPOT vigentes a la fecha (AAAA-MM-DD). */
  listDetraccionRates(date?: string): Promise<ContabilidadDetraccionRatesResponse>
  listDetracciones(params?: { periodId?: string; status?: string }): Promise<ContabilidadDetraccionesResponse>
  createDetraccion(body: CreateDetraccionBody): Promise<ContabilidadDetraccionDTO>
  payDetraccion(id: string, body: PayDetraccionBody): Promise<ContabilidadDetraccionDTO>

  listRetentions(params?: { periodId?: string; retentionType?: string }): Promise<ContabilidadRetentionsResponse>
  createRetention(body: CreateRetentionBody): Promise<ContabilidadRetentionDTO>

  listPerceptions(params?: { periodId?: string }): Promise<ContabilidadPerceptionsResponse>
  createPerception(body: CreatePerceptionBody): Promise<ContabilidadPerceptionDTO>

  /** Anula una detracción / retención / percepción (revierte su asiento). */
  cancelWithholding(kind: WithholdingKind, id: string, body: CancelWithholdingBody): Promise<unknown>

  /** Comprobantes de venta o compra del periodo para vincular. */
  listInvoicesForLink(
    source: 'SALES' | 'PURCHASE',
    params: { periodId?: string; search?: string },
  ): Promise<TaxInvoiceLookupDTO[]>
  /** Cajas y cuentas bancarias activas (pago de detracciones). */
  listPaymentSources(): Promise<{ cash: TaxPaymentSourceDTO[]; bank: TaxPaymentSourceDTO[] }>
}
