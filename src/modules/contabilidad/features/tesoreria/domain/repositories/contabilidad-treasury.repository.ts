import type {
  ContabilidadBankAccountDTO,
  ContabilidadBankReconciliationDTO,
  ContabilidadCashBoxDTO,
  ContabilidadTreasuryMovementDTO,
  ContabilidadTreasuryMovementsResponse,
  CancelTreasuryBody,
  CreateTreasuryMovementBody,
  CreateTreasuryTransferBody,
  ListTreasuryMovementsParams,
  ListTreasuryTransfersParams,
  TreasuryTransfersResponse,
} from '../treasury.types'
export interface ContabilidadTreasuryRepository {
  listCashBoxes(): Promise<{ cashBoxes: ContabilidadCashBoxDTO[] }>
  createCashBox(body: { code: string; name: string; accountId: string }): Promise<ContabilidadCashBoxDTO>
  updateCashBox(
    id: string,
    body: Partial<{ code: string; name: string; accountId: string; isActive: boolean }>,
  ): Promise<ContabilidadCashBoxDTO>
  listBankAccounts(): Promise<{ bankAccounts: ContabilidadBankAccountDTO[] }>
  createBankAccount(body: {
    code: string
    bankName: string
    accountNumber: string
    cci?: string | null
    currency?: string
    accountId: string
  }): Promise<ContabilidadBankAccountDTO>
  updateBankAccount(
    id: string,
    body: Partial<{
      code: string
      bankName: string
      accountNumber: string
      cci: string | null
      currency: string
      accountId: string
      isActive: boolean
    }>,
  ): Promise<ContabilidadBankAccountDTO>
  listMovements(params: ListTreasuryMovementsParams): Promise<ContabilidadTreasuryMovementsResponse>
  createMovement(body: CreateTreasuryMovementBody): Promise<ContabilidadTreasuryMovementDTO>
  createTransfer(
    body: CreateTreasuryTransferBody,
  ): Promise<{ movements: ContabilidadTreasuryMovementDTO[] }>
  /** Anula un movimiento manual (revierte su asiento). */
  cancelMovement(id: string, body: CancelTreasuryBody): Promise<unknown>
  /** Anula ambos lados de una transferencia. */
  cancelTransfer(transferGroupId: string, body: CancelTreasuryBody): Promise<unknown>
  /** Transferencias agrupadas en el servidor (ambas patas, importes, diferencia de cambio). */
  listTransfers(params: ListTreasuryTransfersParams): Promise<TreasuryTransfersResponse>
  getReconciliation(
    bankAccountId: string,
    periodId: string,
  ): Promise<{
    reconciliation: ContabilidadBankReconciliationDTO | null
    movements: ContabilidadTreasuryMovementDTO[]
    statusLabels?: Record<string, string>
  }>
  upsertReconciliation(body: {
    bankAccountId: string
    periodId: string
    statementBalance: number | string
    notes?: string | null
  }): Promise<ContabilidadBankReconciliationDTO>
  toggleMovementReconciled(
    reconciliationId: string,
    movementId: string,
    reconciled: boolean,
  ): Promise<ContabilidadBankReconciliationDTO>
  /** Justificación obligatoria si la diferencia ≠ 0 (mínimo 10 caracteres). */
  closeReconciliation(id: string, justification?: string | null): Promise<ContabilidadBankReconciliationDTO>
}
