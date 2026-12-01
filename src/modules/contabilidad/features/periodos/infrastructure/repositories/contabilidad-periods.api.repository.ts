import { apiClient } from '@shared/infrastructure/http/api-client'
import { getContabilidadApiScope } from '../../../../config/api-scope'
import type { ContabilidadPeriodsResponse } from '../../domain/period.types'
import type { ContabilidadPeriodsRepository } from '../../domain/repositories/contabilidad-periods.repository'
function qs(params: Record<string, string | undefined>) {
  const u = new URLSearchParams()
  Object.entries({ ...getContabilidadApiScope(), ...params }).forEach(([k, v]) => {
    if (v !== undefined && v !== '') u.set(k, String(v))
  })
  return u.toString()
}

export const contabilidadPeriodsApiRepository: ContabilidadPeriodsRepository = {
  list: (year) =>
    apiClient
      .get<ContabilidadPeriodsResponse>(
        `/contabilidad-periods?${qs({ year: year !== undefined ? String(year) : undefined })}`,
      )
      .then((r) => r.data),

  createYear: (year) => {
    const { legalEntityId } = getContabilidadApiScope() as { legalEntityId?: string }
    return apiClient
      .post<ContabilidadPeriodsResponse>(`/contabilidad-periods/year?${qs({})}`, {
        year,
        ...(legalEntityId ? { legalEntityId } : {}),
      })
      .then((r) => r.data)
  },
}
