/**
 * Flujo de caja de Tesorería: las transferencias entre cajas y bancos propios no son
 * ingresos ni egresos de la empresa (se compensan); se separan de los totales.
 */
export interface CashFlowTreasuryRowLike {
  movementType: string
  inAmount: string
  outAmount: string
}

export const isInternalTransferRow = (r: Pick<CashFlowTreasuryRowLike, 'movementType'>) =>
  r.movementType === 'TRANSFER_IN' || r.movementType === 'TRANSFER_OUT'

export function cashFlowTreasuryTotals(rows: readonly CashFlowTreasuryRowLike[]): {
  totalIn: number
  totalOut: number
  net: number
  transfersIn: number
  transfersOut: number
} {
  const r = (n: number) => Math.round(n * 100) / 100
  let totalIn = 0
  let totalOut = 0
  let transfersIn = 0
  let transfersOut = 0
  for (const row of rows) {
    const inAmt = Number(row.inAmount) || 0
    const outAmt = Number(row.outAmount) || 0
    if (isInternalTransferRow(row)) {
      transfersIn += inAmt
      transfersOut += outAmt
    } else {
      totalIn += inAmt
      totalOut += outAmt
    }
  }
  return { totalIn: r(totalIn), totalOut: r(totalOut), net: r(totalIn - totalOut), transfersIn: r(transfersIn), transfersOut: r(transfersOut) }
}
