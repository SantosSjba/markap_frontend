import { getContabilidadApiScope } from '../../../../config/api-scope'
import { apiClient } from '@shared/infrastructure/http/api-client'
import type { ContabilidadCpeRepository } from '../../domain/repositories/contabilidad-cpe.repository'
import type {
  ContabilidadCpeEmitResultDTO,
  CpeConnectionTestResult,
  ContabilidadCpeProviderConfigResponse,
  CpeSalesNoteLookupDTO,
  CpeVoidCandidateDTO,
} from '../../domain/cpe.types'
import { downloadBlobFile } from '@shared/infrastructure/browser/download-file'

function qs(extra?: Record<string, string | undefined>) {
  const u = new URLSearchParams()
  Object.entries({ ...getContabilidadApiScope(), ...extra }).forEach(([k, v]) => {
    if (v !== undefined && v !== '') u.set(k, String(v))
  })
  return u.toString()
}

interface SalesNoteRow {
  id: string
  fullNumber: string
  issueDate: string
  customerName: string
  customerRuc: string
  invoiceId: string | null
  invoiceFullNumber: string | null
  totalAmount: string
  reason: string | null
  status: string
  electronicStatus?: string | null
  electronicStatusLabel?: string | null
}

interface SalesInvoiceRow {
  id: string
  fullNumber: string
  issueDate: string
  customerName: string
  totalAmount: string
  electronicStatus: string
  status: string
  documentType: string
  sunatDocumentCode?: string
}

export const contabilidadCpeApiRepository: ContabilidadCpeRepository = {
  getProviderConfig: () =>
    apiClient
      .get<ContabilidadCpeProviderConfigResponse>(`/contabilidad-cpe/provider-config?${qs()}`)
      .then((r) => r.data),

  saveProviderConfig: (body) =>
    apiClient
      .put<ContabilidadCpeProviderConfigResponse>(`/contabilidad-cpe/provider-config?${qs()}`, body)
      .then((r) => r.data),

  testProviderConfig: (body) =>
    apiClient
      .post<CpeConnectionTestResult>(`/contabilidad-cpe/provider-config/test?${qs()}`, body)
      .then((r) => r.data),

  refreshDocumentStatus: (logId) =>
    apiClient
      .post<ContabilidadCpeEmitResultDTO>(`/contabilidad-cpe/documents/${logId}/refresh-status?${qs()}`)
      .then((r) => r.data),

  emitSalesInvoice: (invoiceId) =>
    apiClient
      .post<ContabilidadCpeEmitResultDTO>(`/contabilidad-cpe/emit/sales-invoices/${invoiceId}?${qs()}`)
      .then((r) => r.data),

  emitSalesNote: (kind, noteId, reasonCode) =>
    apiClient
      .post<ContabilidadCpeEmitResultDTO>(
        `/contabilidad-cpe/emit/${kind === 'CREDIT' ? 'sales-credit-notes' : 'sales-debit-notes'}/${noteId}?${qs()}`,
        reasonCode ? { reasonCode } : {},
      )
      .then((r) => r.data),

  sendDailySummary: (issueDate) =>
    apiClient
      .post<ContabilidadCpeEmitResultDTO>(`/contabilidad-cpe/emit/daily-summary?${qs()}`, { issueDate })
      .then((r) => r.data),

  voidInvoices: (invoiceIds, reason) =>
    apiClient
      .post<ContabilidadCpeEmitResultDTO>(`/contabilidad-cpe/emit/voided-documents?${qs()}`, { invoiceIds, reason })
      .then((r) => r.data),

  async downloadArtifact(logId, kind) {
    const response = await apiClient.get<Blob>(`/contabilidad-cpe/documents/${logId}/${kind}?${qs()}`, {
      responseType: 'blob',
    })
    const disposition = response.headers['content-disposition'] ?? response.headers['Content-Disposition']
    const match = typeof disposition === 'string' ? disposition.match(/filename="?([^"]+)"?/) : null
    const fileName = match?.[1] ?? `${logId}.${kind === 'xml' ? 'xml' : 'cdr.xml'}`
    downloadBlobFile(fileName, response.data)
  },

  async listSalesNotes(kind, periodId) {
    const path = kind === 'CREDIT' ? 'credit-notes' : 'debit-notes'
    const { data } = await apiClient.get<{ creditNotes?: SalesNoteRow[]; debitNotes?: SalesNoteRow[] }>(
      `/contabilidad-sales/${path}?${qs({ periodId, status: 'ACTIVE' })}`,
    )
    const rows = (kind === 'CREDIT' ? data.creditNotes : data.debitNotes) ?? []
    return rows.map<CpeSalesNoteLookupDTO>((n) => ({
      id: n.id,
      kind,
      fullNumber: n.fullNumber,
      issueDate: n.issueDate,
      customerName: n.customerName,
      customerRuc: n.customerRuc,
      invoiceId: n.invoiceId,
      invoiceFullNumber: n.invoiceFullNumber,
      totalAmount: n.totalAmount,
      reason: n.reason,
      status: n.status,
      electronicStatus: n.electronicStatus ?? null,
      electronicStatusLabel: n.electronicStatusLabel ?? null,
    }))
  },

  async listVoidCandidates(periodId, includeBoletas = false) {
    const { data } = await apiClient.get<{ invoices: SalesInvoiceRow[] }>(
      `/contabilidad-sales/invoices?${qs({ periodId, documentType: includeBoletas ? undefined : 'FACTURA' })}`,
    )
    return (data.invoices ?? [])
      .filter(
        (i) =>
          i.documentType === 'FACTURA' ||
          i.sunatDocumentCode === '01' ||
          (includeBoletas && (i.documentType === 'BOLETA' || i.sunatDocumentCode === '03')),
      )
      .map<CpeVoidCandidateDTO>((i) => ({
        id: i.id,
        fullNumber: i.fullNumber,
        issueDate: i.issueDate,
        customerName: i.customerName,
        totalAmount: i.totalAmount,
        electronicStatus: i.electronicStatus,
        status: i.status,
      }))
  },
}
