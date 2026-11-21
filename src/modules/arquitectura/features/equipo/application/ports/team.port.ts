import { createServiceKey } from '@shared/application/ports/service-key'
import type { ArquitecturaTeamRepository } from '../../domain/repositories/team.repository'
export const arquitecturaTeamRepositoryKey = createServiceKey<ArquitecturaTeamRepository>(
  'arquitectura.features.equipo.team',
)
