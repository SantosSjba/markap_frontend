import { computed, unref, type MaybeRef } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { useService } from '@shared/presentation/di/services'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateQuerySubtree } from '@shared/utils/invalidateQuerySubtree'
import { companyAccountsRepositoryKey } from '../../application/ports/company-accounts.port'
import type {
  CompanyAccount,
  CompanyAccountPayload,
  CompanyAccountsAppSlug,
} from '../../domain/company-account.types'

export const companyAccountKeys = {
  root: ['company-accounts'] as const,
  catalog: () => [...companyAccountKeys.root, 'catalog'] as const,
  list: (slug: CompanyAccountsAppSlug, includeInactive: boolean) =>
    [...companyAccountKeys.root, slug, includeInactive ? 'all' : 'active'] as const,
}

/** Bancos, cajas y billeteras del Perú (fijo en el servidor) */
export function useCompanyAccountCatalog() {
  const repo = useService(companyAccountsRepositoryKey)
  return useQuery({
    queryKey: companyAccountKeys.catalog(),
    queryFn: () => repo.getCatalog(),
    staleTime: Infinity,
  })
}

/** Cuentas de una aplicación; sin `includeInactive` solo las que se pueden elegir al pagar */
export function useCompanyAccounts(
  applicationSlug: CompanyAccountsAppSlug,
  includeInactive: MaybeRef<boolean> = false,
) {
  const repo = useService(companyAccountsRepositoryKey)
  return useQuery({
    queryKey: computed(() => companyAccountKeys.list(applicationSlug, unref(includeInactive))),
    queryFn: () => repo.list(applicationSlug, unref(includeInactive)),
    staleTime: 30_000,
  })
}

function useAccountMutation<T>(
  fn: (vars: T) => Promise<unknown>,
  messages: { success: string; error: string },
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void invalidateQuerySubtree(qc, companyAccountKeys.root)
      void markapAlert.toast.success(messages.success)
    },
    onError: (err) => {
      void markapAlert.toast.error(messages.error, getApiErrorMessage(err))
    },
  })
}

export function useCreateCompanyAccount(applicationSlug: CompanyAccountsAppSlug) {
  const repo = useService(companyAccountsRepositoryKey)
  return useAccountMutation((data: CompanyAccountPayload) => repo.create(applicationSlug, data), {
    success: 'Cuenta registrada',
    error: 'No se pudo registrar la cuenta',
  })
}

export function useUpdateCompanyAccount(applicationSlug: CompanyAccountsAppSlug) {
  const repo = useService(companyAccountsRepositoryKey)
  return useAccountMutation(
    ({ id, data }: { id: string; data: Partial<CompanyAccountPayload> }) =>
      repo.update(applicationSlug, id, data),
    { success: 'Cuenta actualizada', error: 'No se pudo actualizar la cuenta' },
  )
}

export function useDeleteCompanyAccount(applicationSlug: CompanyAccountsAppSlug) {
  const repo = useService(companyAccountsRepositoryKey)
  return useAccountMutation((account: CompanyAccount) => repo.remove(applicationSlug, account.id), {
    success: 'Cuenta eliminada',
    error: 'No se pudo eliminar la cuenta',
  })
}
