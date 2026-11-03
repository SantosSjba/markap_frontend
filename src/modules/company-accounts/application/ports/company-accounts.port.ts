import { createServiceKey } from '@shared/application/ports/service-key'
import type { CompanyAccountsRepository } from '../../domain/repositories/company-accounts.repository'
export const companyAccountsRepositoryKey = createServiceKey<CompanyAccountsRepository>(
  'company-accounts.company-accounts',
)
