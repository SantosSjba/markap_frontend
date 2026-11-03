import { apiClient } from '@shared/infrastructure/http/api-client'
import type {
  CompanyAccount,
  CompanyAccountCatalog,
} from '../../domain/company-account.types'
import type { CompanyAccountsRepository } from '../../domain/repositories/company-accounts.repository'

export const companyAccountsApiRepository: CompanyAccountsRepository = {
  getCatalog: () =>
    apiClient.get<CompanyAccountCatalog>('/company-accounts/catalog').then((r) => r.data),

  list: (applicationSlug, includeInactive = false) =>
    apiClient
      .get<CompanyAccount[]>('/company-accounts', {
        params: { applicationSlug, ...(includeInactive ? { includeInactive: 'true' } : {}) },
      })
      .then((r) => r.data),

  create: (applicationSlug, data) =>
    apiClient
      .post<CompanyAccount>('/company-accounts', data, { params: { applicationSlug } })
      .then((r) => r.data),

  update: (applicationSlug, id, data) =>
    apiClient
      .patch<CompanyAccount>(`/company-accounts/${id}`, data, { params: { applicationSlug } })
      .then((r) => r.data),

  remove: (applicationSlug, id) =>
    apiClient
      .delete(`/company-accounts/${id}`, { params: { applicationSlug } })
      .then(() => undefined),
}
