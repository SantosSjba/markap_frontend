/**
 * Reglas puras de tesorería (sin framework): sentido de los movimientos, contrapartidas
 * permitidas, qué se puede anular desde tesorería y filas de transferencias.
 */

export interface TreasuryMovementLike {
  id: string
  movementType: string
  sourceType: string
  cashBoxCode: string | null
  cashBoxName: string | null
  bankCode: string | null
  bankName: string | null
  transferGroupId: string | null
  currencyCode: string
  foreignAmount: string | null
  exchangeRate: string | null
  amount: string
  fxDifference?: string
  movementDate: string
  description: string
  originType?: string
  status?: string
  journalEntryId: string | null
  cancelReason?: string | null
}

/** Ingreso a caja/banco (incluye la llegada de una transferencia). */
export function isInflow(movementType: string): boolean {
  return movementType === 'IN' || movementType === 'TRANSFER_IN'
}

export function isTransferMovement(m: Pick<TreasuryMovementLike, 'movementType' | 'originType' | 'transferGroupId'>): boolean {
  return (
    m.originType === 'TRANSFER' || m.movementType === 'TRANSFER_IN' || m.movementType === 'TRANSFER_OUT' || !!m.transferGroupId
  )
}

/** Importe en la moneda de la caja/cuenta (en soles si es PEN). */
export function accountAmount(m: Pick<TreasuryMovementLike, 'currencyCode' | 'foreignAmount' | 'amount'>): number {
  return m.currencyCode !== 'PEN' && m.foreignAmount ? Number(m.foreignAmount) : Number(m.amount)
}

/** Nombre de la caja o cuenta bancaria del movimiento. */
export function movementAccountLabel(m: Pick<TreasuryMovementLike, 'sourceType' | 'cashBoxCode' | 'cashBoxName' | 'bankCode' | 'bankName'>): string {
  if (m.sourceType === 'BANK') return m.bankName ?? m.bankCode ?? 'Banco'
  return m.cashBoxName ?? m.cashBoxCode ?? 'Caja'
}

/**
 * Contrapartidas no permitidas en movimientos manuales (backend: 12 → cobros, 42 → pagos,
 * 10 → transferencias). Devuelve el motivo o null.
 */
export function offsetAccountViolation(accountCode: string): string | null {
  const code = accountCode.trim()
  if (code.startsWith('12')) return 'Las cuentas por cobrar se mueven registrando un cobro del comprobante.'
  if (code.startsWith('42')) return 'Las cuentas por pagar se mueven registrando un pago del comprobante.'
  if (code.startsWith('10')) return 'Entre cajas y bancos use una transferencia.'
  return null
}

export type MovementCancelMode = 'MOVEMENT' | 'TRANSFER' | 'DOCUMENT' | 'NONE'

/**
 * Cómo se anula un movimiento: los manuales aquí; las transferencias anulando ambos lados;
 * los generados por cobros, pagos o tributos se anulan desde su documento.
 */
export function movementCancelMode(m: Pick<TreasuryMovementLike, 'status' | 'originType' | 'transferGroupId' | 'movementType'>): MovementCancelMode {
  if (m.status === 'CANCELLED') return 'NONE'
  if (isTransferMovement({ movementType: m.movementType, originType: m.originType, transferGroupId: m.transferGroupId })) {
    return m.transferGroupId ? 'TRANSFER' : 'NONE'
  }
  if (!m.originType || m.originType === 'MANUAL') return 'MOVEMENT'
  return 'DOCUMENT'
}

export interface TransferPair {
  groupId: string
  date: string
  description: string
  fromLabel: string
  fromCurrency: string
  fromAmount: number
  fromPen: number
  toLabel: string
  toCurrency: string
  toAmount: number
  toPen: number
  /** + ganancia (776), − pérdida (676). */
  fxDifference: number
  status: string
  cancelReason: string | null
  journalEntryId: string | null
}

/** Transferencia tal como la agrupa el backend (GET contabilidad-treasury/transfers). */
export interface TreasuryTransferLike {
  transferGroupId: string
  movementDate: string
  description: string
  status: string
  from: { label: string; currencyCode: string; amount: string; amountPen: string }
  to: { label: string; currencyCode: string; amount: string; amountPen: string }
  fxDifference: string
  cancelReason: string | null
  journalEntryId: string | null
}

/** Fila de la tabla de transferencias (importes numéricos) a partir del DTO del backend. */
export function toTransferRow(t: TreasuryTransferLike): TransferPair {
  return {
    groupId: t.transferGroupId,
    date: t.movementDate,
    description: t.description,
    fromLabel: t.from.label,
    fromCurrency: t.from.currencyCode,
    fromAmount: Number(t.from.amount),
    fromPen: Number(t.from.amountPen),
    toLabel: t.to.label,
    toCurrency: t.to.currencyCode,
    toAmount: Number(t.to.amount),
    toPen: Number(t.to.amountPen),
    fxDifference: Number(t.fxDifference),
    status: t.status,
    cancelReason: t.cancelReason,
    journalEntryId: t.journalEntryId,
  }
}

/**
 * Totales de ingresos/egresos vigentes en soles (sin anulados). Con `excludeTransfers` las
 * transferencias internas entre cajas y bancos no cuentan como ingreso ni egreso: se
 * informan aparte (`transfersIn` / `transfersOut`, en soles).
 */
export function movementTotals(
  movements: TreasuryMovementLike[],
  options: { excludeTransfers?: boolean } = {},
): { inflow: number; outflow: number; net: number; transfersIn: number; transfersOut: number } {
  let inflow = 0
  let outflow = 0
  let transfersIn = 0
  let transfersOut = 0
  for (const m of movements) {
    if (m.status === 'CANCELLED') continue
    const amount = Number(m.amount)
    if (options.excludeTransfers && isTransferMovement(m)) {
      if (isInflow(m.movementType)) transfersIn += amount
      else transfersOut += amount
      continue
    }
    if (isInflow(m.movementType)) inflow += amount
    else outflow += amount
  }
  const r = (n: number) => Math.round(n * 100) / 100
  return { inflow: r(inflow), outflow: r(outflow), net: r(inflow - outflow), transfersIn: r(transfersIn), transfersOut: r(transfersOut) }
}

/** Caja o cuenta bancaria con su saldo de tesorería y el contable de su cuenta. */
export interface TreasuryLedgerRow {
  accountId: string
  isActive: boolean
  /** Saldo de tesorería en soles. */
  balancePen: number
  ledgerBalance?: string
}

/**
 * Saldo de tesorería vs. contable de un conjunto de cajas/cuentas activas. El contable se
 * suma una vez por cuenta (varias cajas pueden compartir la 1011). `hasLedger` es falso si
 * el backend no informó saldos contables.
 */
export function treasuryLedgerSummary(rows: TreasuryLedgerRow[]): {
  treasury: number
  ledger: number
  difference: number
  hasLedger: boolean
} {
  const r = (n: number) => Math.round(n * 100) / 100
  const active = rows.filter((x) => x.isActive)
  const treasury = active.reduce((s, x) => s + x.balancePen, 0)
  const byAccount = new Map<string, number>()
  let hasLedger = active.length > 0
  for (const x of active) {
    if (x.ledgerBalance == null) {
      hasLedger = false
      continue
    }
    byAccount.set(x.accountId, Number(x.ledgerBalance))
  }
  const ledger = [...byAccount.values()].reduce((s, v) => s + v, 0)
  return { treasury: r(treasury), ledger: r(ledger), difference: hasLedger ? r(ledger - treasury) : 0, hasLedger }
}

/** Diferencia contable − tesorería que merece aviso (más de medio céntimo). */
export const hasLedgerDifference = (difference: number | string | null | undefined) =>
  Math.abs(Number(difference ?? 0)) >= 0.005

export const TREASURY_LEDGER_HELP =
  'Saldo contable: saldo de la cuenta en el libro mayor (asientos registrados). Difiere del saldo de tesorería cuando hay movimientos registrados por asientos manuales (o datos antiguos) sobre la cuenta sin un movimiento de caja o banco. Para que coincidan, registre esos importes como movimientos de tesorería o revise los asientos manuales.'
