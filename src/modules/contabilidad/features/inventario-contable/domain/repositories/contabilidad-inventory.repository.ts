import type {
  ContabilidadInventoryItemDTO,
  ContabilidadInventoryItemsResponse,
  ContabilidadInventoryKardexDTO,
  ContabilidadInventoryMovementDTO,
  CreateInventoryItemBody,
  CreateInventoryMovementBody,
  InventoryCatalogDTO,
  InventoryFormat131DTO,
  InventoryKardexWindow,
  InventoryValuedBalanceDTO,
  InventoryValuedParams,
  UpdateInventoryItemBody,
} from '../inventory.types'

export interface InventoryFileDownload {
  data: Blob
  headers: Record<string, unknown>
}

export interface ContabilidadInventoryRepository {
  getCatalog(): Promise<InventoryCatalogDTO>
  listItems(params: Record<string, string | undefined>): Promise<ContabilidadInventoryItemsResponse>
  createItem(body: CreateInventoryItemBody): Promise<ContabilidadInventoryItemDTO>
  updateItem(id: string, body: UpdateInventoryItemBody): Promise<ContabilidadInventoryItemDTO>
  listMovements(
    params: Record<string, string | undefined>,
  ): Promise<{ movements: ContabilidadInventoryMovementDTO[] }>
  createMovement(body: CreateInventoryMovementBody): Promise<ContabilidadInventoryMovementDTO>
  annulMovement(id: string, reason: string): Promise<ContabilidadInventoryMovementDTO>
  getKardex(itemId: string, window: InventoryKardexWindow): Promise<ContabilidadInventoryKardexDTO>
  getValuedBalance(params: InventoryValuedParams): Promise<InventoryValuedBalanceDTO>
  exportValuedBalance(params: InventoryValuedParams): Promise<InventoryFileDownload>
  getFormat131(periodId: string, itemId?: string): Promise<InventoryFormat131DTO>
  exportFormat131(periodId: string, itemId?: string): Promise<InventoryFileDownload>
}
