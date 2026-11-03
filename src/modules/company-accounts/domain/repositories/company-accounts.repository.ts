import type {
  CompanyAccount,
  CompanyAccountCatalog,
  CompanyAccountPayload,
  CompanyAccountsAppSlug,
} from '../company-account.types'

export interface CompanyAccountsRepository {
  getCatalog(): Promise<CompanyAccountCatalog>
  list(applicationSlug: CompanyAccountsAppSlug, includeInactive?: boolean): Promise<CompanyAccount[]>
  create(applicationSlug: CompanyAccountsAppSlug, data: CompanyAccountPayload): Promise<CompanyAccount>
  update(
    applicationSlug: CompanyAccountsAppSlug,
    id: string,
    data: Partial<CompanyAccountPayload>,
  ): Promise<CompanyAccount>
  remove(applicationSlug: CompanyAccountsAppSlug, id: string): Promise<void>
}
