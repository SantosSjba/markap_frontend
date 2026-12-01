export const CONTABILIDAD_TREASURY_APP_SLUG = 'contabilidad'

export const TREASURY_SOURCE_TYPE = {
  CASH: 'CASH',
  BANK: 'BANK',
} as const

export const TREASURY_MOVEMENT_TYPE = {
  IN: 'IN',
  OUT: 'OUT',
  TRANSFER_OUT: 'TRANSFER_OUT',
  TRANSFER_IN: 'TRANSFER_IN',
} as const

export const TREASURY_MOVEMENT_TYPE_LABELS: Record<string, string> = {
  IN: 'Ingreso',
  OUT: 'Egreso',
  TRANSFER_OUT: 'Transferencia (salida)',
  TRANSFER_IN: 'Transferencia (ingreso)',
}

export const TREASURY_SOURCE_TYPE_LABELS: Record<string, string> = {
  CASH: 'Caja',
  BANK: 'Banco',
}

export interface ContabilidadCashBoxDTO {
  id: string
  accountId: string
  accountCode: string
  accountName: string
  code: string
  name: string
  isActive: boolean
  balance: string
  /** Saldo contable (libro mayor) de la cuenta asociada, en soles. */
  ledgerBalance?: string
  /** Saldo contable − saldo de tesorería (soles). */
  ledgerDifference?: string
  /** La cuenta contable la comparten varias cajas/cuentas: su saldo contable es del conjunto. */
  ledgerAccountShared?: boolean
}

export interface ContabilidadBankAccountDTO {
  id: string
  accountId: string
  accountCode: string
  accountName: string
  code: string
  bankName: string
  accountNumber: string
  cci: string | null
  currency: string
  isActive: boolean
  /** Saldo en la moneda de la cuenta. */
  balance: string
  /** Saldo en soles (al TC de cada movimiento). */
  balancePen?: string
  /** Saldo contable (libro mayor) de la cuenta asociada, en soles. */
  ledgerBalance?: string
  /** Saldo contable − saldo de tesorería (soles). */
  ledgerDifference?: string
  /** La cuenta contable la comparten varias cajas/cuentas: su saldo contable es del conjunto. */
  ledgerAccountShared?: boolean
}

export interface ContabilidadTreasuryMovementDTO {
  id: string
  periodId: string
  movementType: string
  sourceType: string
  cashBoxId: string | null
  cashBoxCode: string | null
  cashBoxName: string | null
  bankAccountId: string | null
  bankCode: string | null
  bankName: string | null
  offsetAccountId: string | null
  offsetAccountCode: string | null
  offsetAccountName: string | null
  transferGroupId: string | null
  currencyCode: string
  foreignAmount: string | null
  exchangeRate: string | null
  /** Importe en soles. */
  amount: string
  /** Diferencia de cambio en soles (transferencias entre monedas): + ganancia, − pérdida. */
  fxDifference?: string
  movementDate: string
  description: string
  /** MANUAL, TRANSFER, SALES_COLLECTION, PURCHASE_PAYMENT, DETRACCION, PERCEPTION. */
  originType?: string
  /** ACTIVE o CANCELLED. */
  status?: string
  journalEntryId: string | null
  reconciliationId: string | null
  reconciledAt: string | null
  cancelledAt?: string | null
  cancelledBy?: string | null
  cancelReason?: string | null
  createdAt: string
}

export interface ContabilidadBankReconciliationDTO {
  id: string
  bankAccountId: string
  bankCode: string
  bankName: string
  periodId: string
  /** Último día del periodo: corte del saldo en libros. */
  periodEndDate?: string
  /** Moneda de la cuenta (extracto y saldos en esta moneda). */
  currency?: string
  statementBalance: string
  /** Saldo en libros al cierre del periodo. */
  bookBalance: string
  bookBalanceSource?: 'LEDGER' | 'SUBLEDGER'
  /** Registrado en libros y no marcado en el extracto. */
  pendingIn?: string
  pendingOut?: string
  /** Libros − ingresos en tránsito + egresos en tránsito. */
  adjustedBookBalance?: string
  /** Extracto − saldo ajustado. */
  difference: string
  reconciledCount: number
  pendingCount: number
  notes: string | null
  status: string
  justification?: string | null
  closedDifference?: string | null
  closedBy?: string | null
  closedAt: string | null
}

export interface CreateTreasuryMovementBody {
  periodId: string
  movementType: 'IN' | 'OUT'
  sourceType: 'CASH' | 'BANK'
  cashBoxId?: string | null
  bankAccountId?: string | null
  offsetAccountId: string
  /** En la moneda de la caja/cuenta. */
  amount: number | string
  /** TC manual (3 decimales) si la cuenta está en moneda extranjera. */
  exchangeRate?: number | string | null
  movementDate: string
  description: string
}

/** Pata de una transferencia (salida o ingreso). */
export interface TreasuryTransferLegDTO {
  movementId: string
  sourceType: string
  cashBoxId: string | null
  bankAccountId: string | null
  /** Nombre de la caja o cuenta bancaria. */
  label: string
  currencyCode: string
  /** Importe en la moneda de la caja/cuenta. */
  amount: string
  /** Importe en soles. */
  amountPen: string
  exchangeRate: string | null
}

/** Transferencia agrupada por el backend (GET contabilidad-treasury/transfers). */
export interface TreasuryTransferDTO {
  transferGroupId: string
  periodId: string
  movementDate: string
  description: string
  status: string
  statusLabel: string
  from: TreasuryTransferLegDTO
  to: TreasuryTransferLegDTO
  /** Diferencia de cambio en soles: + ganancia (776), − pérdida (676). */
  fxDifference: string
  journalEntryId: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  cancelReason: string | null
  createdAt: string
}

export interface TreasuryTransfersResponse {
  transfers: TreasuryTransferDTO[]
  /** Totales del periodo (vigentes) sin el filtro de estado. */
  totals: { count: number; cancelled: number; movedPen: string; fxDifference: string }
  statusLabels: Record<string, string>
}

export interface ListTreasuryTransfersParams {
  periodId?: string
  status?: string
  dateFrom?: string
  dateTo?: string
  search?: string
}

export interface CreateTreasuryTransferBody {
  periodId: string
  fromType: 'CASH' | 'BANK'
  fromCashBoxId?: string | null
  fromBankAccountId?: string | null
  toType: 'CASH' | 'BANK'
  toCashBoxId?: string | null
  toBankAccountId?: string | null
  /** Importe que sale, en la moneda del origen. */
  amount: number | string
  /** Importe que llega, en la moneda del destino (obligatorio si las monedas difieren). */
  toAmount?: number | string | null
  fromExchangeRate?: number | string | null
  toExchangeRate?: number | string | null
  movementDate: string
  description: string
}

export interface CancelTreasuryBody {
  reason: string
  reversalDate?: string | null
}

export const TREASURY_ORIGIN_TYPE_LABELS: Record<string, string> = {
  MANUAL: 'Movimiento manual',
  TRANSFER: 'Transferencia',
  SALES_COLLECTION: 'Cobro de cliente',
  PURCHASE_PAYMENT: 'Pago a proveedor',
  DETRACCION: 'Depósito de detracción',
  PERCEPTION: 'Percepción',
}

export const TREASURY_ORIGIN_FILTER_OPTIONS = [
  { value: '', label: 'Todos los orígenes' },
  ...Object.entries(TREASURY_ORIGIN_TYPE_LABELS).map(([value, label]) => ({ value, label })),
]

export const TREASURY_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'ACTIVE', label: 'Vigentes' },
  { value: 'CANCELLED', label: 'Anulados' },
]

export const RECONCILIATION_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Abierta',
  CLOSED: 'Cerrada',
}

export interface ContabilidadTreasuryMovementsResponse {
  movements: ContabilidadTreasuryMovementDTO[]
  movementTypeLabels: Record<string, string>
  originTypeLabels?: Record<string, string>
  statusLabels?: Record<string, string>
}

export interface ListTreasuryMovementsParams {
  periodId?: string
  cashBoxId?: string
  bankAccountId?: string
  movementType?: string
  sourceType?: string
  search?: string
  dateFrom?: string
  dateTo?: string
  status?: string
  originType?: string
  unreconciledOnly?: string
}

export const TREASURY_MOVEMENT_FILTER_OPTIONS = [
  { value: '', label: 'Todos los tipos' },
  { value: 'IN', label: 'Ingresos' },
  { value: 'OUT', label: 'Egresos' },
  { value: 'TRANSFER_OUT', label: 'Transferencias (salida)' },
  { value: 'TRANSFER_IN', label: 'Transferencias (ingreso)' },
]

export const TREASURY_SOURCE_FILTER_OPTIONS = [
  { value: '', label: 'Todos los medios' },
  { value: 'CASH', label: 'Caja' },
  { value: 'BANK', label: 'Banco' },
]
