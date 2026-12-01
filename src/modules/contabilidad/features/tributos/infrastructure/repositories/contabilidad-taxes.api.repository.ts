import { apiClient } from '@shared/infrastructure/http/api-client'
import { CONTABILIDAD_TAXES_APP_SLUG } from '../../domain/taxes.types'
import type {
  TaxInvoiceLookupDTO,
  TaxPaymentSourceDTO,
  WithholdingKind,
} from '../../domain/taxes.types'
import type { ContabilidadTaxesRepository } from '../../domain/repositories/contabilidad-taxes.repository'

function qs(extra?: Record<string, string | undefined>) {
  const u = new URLSearchParams()
  u.set('applicationSlug', CONTABILIDAD_TAXES_APP_SLUG)
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== '') u.set(k, String(v))
    })
  }
  return u.toString()
}

const CANCEL_PATH: Record<WithholdingKind, string> = {
  DETRACCION: 'detracciones',
  RETENCION: 'retentions',
  PERCEPCION: 'perceptions',
}

/** Campos mínimos de las facturas de venta/compra (fuente: DTOs de contabilidad-sales / -purchases). */
interface InvoiceRow {
  id: string
  fullNumber: string
  issueDate: string
  customerName?: string
  customerRuc?: string
  supplierName?: string
  supplierRuc?: string
  currencyCode?: string
  taxableBase: string
  igvAmount: string
  totalAmount: string
  balanceAmount?: string
  detraccionAmount?: string
  status: string
}

function toLookup(source: 'SALES' | 'PURCHASE', row: InvoiceRow): TaxInvoiceLookupDTO {
  return {
    id: row.id,
    source,
    fullNumber: row.fullNumber,
    issueDate: row.issueDate,
    counterpartyName: (source === 'SALES' ? row.customerName : row.supplierName) ?? '',
    counterpartyRuc: (source === 'SALES' ? row.customerRuc : row.supplierRuc) ?? '',
    currencyCode: row.currencyCode ?? 'PEN',
    taxableBase: row.taxableBase,
    igvAmount: row.igvAmount,
    totalAmount: row.totalAmount,
    balanceAmount: row.balanceAmount ?? row.totalAmount,
    detraccionAmount: row.detraccionAmount ?? '0.00',
    status: row.status,
  }
}

export const contabilidadTaxesApiRepository: ContabilidadTaxesRepository = {
  getDashboard: (periodId) =>
    apiClient.get(`/contabilidad-taxes/dashboard?${qs({ periodId })}`).then((r) => r.data),

  getTaxParameters: (date) =>
    apiClient.get(`/contabilidad-taxes/tax-parameters?${qs({ date })}`).then((r) => r.data),

  exportPdt621: (periodId) =>
    apiClient.get(`/contabilidad-taxes/pdt621-export?${qs({ periodId })}`).then((r) => r.data),

  listDetraccionRates: (date) =>
    apiClient.get(`/contabilidad-taxes/detraccion-rates?${qs({ date })}`).then((r) => r.data),

  listDetracciones: (params) =>
    apiClient.get(`/contabilidad-taxes/detracciones?${qs(params)}`).then((r) => r.data),

  createDetraccion: (body) =>
    apiClient.post(`/contabilidad-taxes/detracciones?${qs()}`, body).then((r) => r.data),

  payDetraccion: (id, body) =>
    apiClient.post(`/contabilidad-taxes/detracciones/${id}/pay?${qs()}`, body).then((r) => r.data),

  listRetentions: (params) =>
    apiClient.get(`/contabilidad-taxes/retentions?${qs(params)}`).then((r) => r.data),

  createRetention: (body) =>
    apiClient.post(`/contabilidad-taxes/retentions?${qs()}`, body).then((r) => r.data),

  listPerceptions: (params) =>
    apiClient.get(`/contabilidad-taxes/perceptions?${qs(params)}`).then((r) => r.data),

  createPerception: (body) =>
    apiClient.post(`/contabilidad-taxes/perceptions?${qs()}`, body).then((r) => r.data),

  cancelWithholding: (kind, id, body) =>
    apiClient
      .post(`/contabilidad-taxes/${CANCEL_PATH[kind]}/${id}/cancel?${qs()}`, body)
      .then((r) => r.data),

  async listInvoicesForLink(source, params) {
    const path = source === 'SALES' ? 'contabilidad-sales' : 'contabilidad-purchases'
    const { data } = await apiClient.get<{ invoices: InvoiceRow[] }>(
      `/${path}/invoices?${qs(params)}`,
    )
    return (data.invoices ?? []).map((row) => toLookup(source, row))
  },

  async listPaymentSources() {
    const [cash, bank] = await Promise.all([
      apiClient.get<{ cashBoxes: { id: string; code: string; name: string; isActive: boolean }[] }>(
        `/contabilidad-treasury/cash-boxes?${qs()}`,
      ),
      apiClient.get<{
        bankAccounts: { id: string; code: string; bankName: string; accountNumber?: string; isActive: boolean }[]
      }>(`/contabilidad-treasury/bank-accounts?${qs()}`),
    ])
    const cashList: TaxPaymentSourceDTO[] = (cash.data.cashBoxes ?? [])
      .filter((c) => c.isActive)
      .map((c) => ({ id: c.id, label: `${c.code} — ${c.name}`, isNationBank: false }))
    const bankList: TaxPaymentSourceDTO[] = (bank.data.bankAccounts ?? [])
      .filter((b) => b.isActive)
      .map((b) => ({
        id: b.id,
        label: `${b.code} — ${b.bankName}${b.accountNumber ? ` · ${b.accountNumber}` : ''}`,
        isNationBank: /naci[oó]n/i.test(b.bankName),
      }))
    return { cash: cashList, bank: bankList }
  },
}
