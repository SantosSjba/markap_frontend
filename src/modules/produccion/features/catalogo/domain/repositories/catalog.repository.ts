import type {
  CreateProduccionFurniturePayload,
  FurnitureCostingQuery,
  FurnitureCostingResult,
  ListProduccionFurnitureParams,
  ListProduccionFurnitureResponse,
  ProduccionFurnitureDetail,
  ProduccionFurnitureStats,
  UpdateProduccionFurniturePayload,
} from '../catalog.types'
export interface ProduccionCatalogRepository {
  getList(params?: ListProduccionFurnitureParams): Promise<ListProduccionFurnitureResponse>
  getStats(): Promise<ProduccionFurnitureStats>
  getById(id: string): Promise<ProduccionFurnitureDetail>
  create(payload: CreateProduccionFurniturePayload): Promise<ProduccionFurnitureDetail>
  update(id: string, payload: UpdateProduccionFurniturePayload): Promise<ProduccionFurnitureDetail>
  delete(id: string): Promise<void>
  getCosting(id: string, query?: FurnitureCostingQuery): Promise<FurnitureCostingResult>
  /** Convierte una ficha a medida en mueble del catálogo. */
  promote(id: string, category: string): Promise<ProduccionFurnitureDetail>
}
