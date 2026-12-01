import type {
  ContabilidadCostCenterDTO,
  CreateContabilidadCostCenterBody,
  UpdateContabilidadCostCenterBody,
} from '../cost-center.types'
export interface ContabilidadCostCentersRepository {
  list(search?: string): Promise<ContabilidadCostCenterDTO[]>
  create(body: CreateContabilidadCostCenterBody): Promise<ContabilidadCostCenterDTO>
  update(id: string, body: UpdateContabilidadCostCenterBody): Promise<ContabilidadCostCenterDTO>
  deactivate(id: string): Promise<ContabilidadCostCenterDTO>
  /** Crea los centros de costo por defecto (solo si no hay ninguno). */
  createDefaults(): Promise<ContabilidadCostCenterDTO[]>
}
