import { apiClient } from '@shared/infrastructure/http/api-client'
import { CONTABILIDAD_PURCHASES_APP_SLUG } from '../../domain/purchases.types'
import type { ContabilidadPurchasesRepository } from '../../domain/repositories/contabilidad-purchases.repository'

function qs(extra?: object) {
  const u = new URLSearchParams()
  u.set('applicationSlug', CONTABILIDAD_PURCHASES_APP_SLUG)
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') u.set(k, String(v))
    })
  }
  return u.toString()
}

const base = '/contabilidad-purchases'

export const contabilidadPurchasesApiRepository: ContabilidadPurchasesRepository = {
  listSuppliers: (params) => apiClient.get(`${base}/suppliers?${qs(params)}`).then((r) => r.data),
  createSupplier: (body) => apiClient.post(`${base}/suppliers?${qs()}`, body).then((r) => r.data),
  updateSupplier: (id, body) => apiClient.patch(`${base}/suppliers/${id}?${qs()}`, body).then((r) => r.data),

  listInvoices: (params) => apiClient.get(`${base}/invoices?${qs(params)}`).then((r) => r.data),
  getInvoice: (id) => apiClient.get(`${base}/invoices/${id}?${qs()}`).then((r) => r.data),
  createInvoice: (body) => apiClient.post(`${base}/invoices?${qs()}`, body).then((r) => r.data),
  cancelInvoice: (id, body) => apiClient.post(`${base}/invoices/${id}/cancel?${qs()}`, body ?? {}).then((r) => r.data),

  listCreditNotes: (params) => apiClient.get(`${base}/credit-notes?${qs(params)}`).then((r) => r.data),
  createCreditNote: (body) => apiClient.post(`${base}/credit-notes?${qs()}`, body).then((r) => r.data),
  cancelCreditNote: (id, body) => apiClient.post(`${base}/credit-notes/${id}/cancel?${qs()}`, body).then((r) => r.data),

  listDebitNotes: (params) => apiClient.get(`${base}/debit-notes?${qs(params)}`).then((r) => r.data),
  createDebitNote: (body) => apiClient.post(`${base}/debit-notes?${qs()}`, body).then((r) => r.data),
  cancelDebitNote: (id, body) => apiClient.post(`${base}/debit-notes/${id}/cancel?${qs()}`, body).then((r) => r.data),

  listPayments: (params) => apiClient.get(`${base}/payments?${qs(params)}`).then((r) => r.data),
  createPayment: (body) => apiClient.post(`${base}/payments?${qs()}`, body).then((r) => r.data),
  cancelPayment: (id, body) => apiClient.post(`${base}/payments/${id}/cancel?${qs()}`, body).then((r) => r.data),
}
