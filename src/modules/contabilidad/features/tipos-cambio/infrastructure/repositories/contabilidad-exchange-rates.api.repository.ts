import { apiClient } from '@shared/infrastructure/http/api-client'
import { CONTABILIDAD_EXCHANGE_RATES_APP_SLUG } from '../../domain/exchange-rate.types'
import type { ContabilidadExchangeRatesRepository } from '../../domain/repositories/contabilidad-exchange-rates.repository'
function qs(extra?: Record<string, string | undefined>) {
  const u = new URLSearchParams()
  u.set('applicationSlug', CONTABILIDAD_EXCHANGE_RATES_APP_SLUG)
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== '') u.set(k, String(v))
    })
  }
  return u.toString()
}

export const contabilidadExchangeRatesApiRepository: ContabilidadExchangeRatesRepository = {
  listRates: (params) =>
    apiClient
      .get(
        `/contabilidad-extensions/exchange-rates?${qs({
          dateFrom: params?.fromDate,
          dateTo: params?.toDate,
          currencyCode: params?.currencyCode,
        })}`,
      )
      .then((r) => r.data),

  // El backend expone POST (crear o actualizar); antes se usaba PUT y fallaba.
  upsertRate: (body) =>
    apiClient.post(`/contabilidad-extensions/exchange-rates?${qs()}`, body).then((r) => r.data),

  deleteRate: (id) =>
    apiClient.delete(`/contabilidad-extensions/exchange-rates/${id}?${qs()}`).then((r) => r.data),

  resolveRate: (params) =>
    apiClient
      .get(
        `/contabilidad-extensions/exchange-rates/resolve?${qs({
          currencyCode: params.currencyCode,
          date: params.date,
          nature: params.nature,
        })}`,
      )
      .then((r) => r.data),
}
