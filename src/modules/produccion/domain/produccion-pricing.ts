/** Copia front de los cálculos del backend (vista previa en vivo). Mismo comportamiento y redondeo. */
const round2 = (x: number): number => Math.round(x * 100) / 100 || 0

export function computeDocumentTotals(i: {
  lines: { quantity: number; unitPrice: number; discountPercent?: number | null }[]
  discountAmount: number
  igvEnabled: boolean
  igvPercent: number
  depositPercent: number
}): { grossSubtotal: number; subtotal: number; igv: number; total: number; suggestedDeposit: number } {
  const gross = i.lines.reduce(
    (s, l) => s + l.quantity * l.unitPrice * (1 - (l.discountPercent ?? 0) / 100),
    0,
  )
  const subtotal = gross - i.discountAmount
  const igv = i.igvEnabled ? (subtotal * i.igvPercent) / 100 : 0
  const total = subtotal + igv
  return {
    grossSubtotal: round2(gross),
    subtotal: round2(subtotal),
    igv: round2(igv),
    total: round2(total),
    suggestedDeposit: round2((total * i.depositPercent) / 100),
  }
}

export function suggestUnitPrice(unitCostBase: number, utilityPercent: number, exchangeRate: number | null): number {
  if (exchangeRate !== null && exchangeRate <= 0) {
    throw new Error('El tipo de cambio debe ser mayor que cero')
  }
  return round2((unitCostBase * (1 + utilityPercent / 100)) / (exchangeRate ?? 1))
}

export function computeOrderBalance(
  total: number,
  payments: { kind: 'DEPOSIT' | 'PARTIAL' | 'BALANCE' | 'REFUND'; amount: number; status: 'PAID' | 'VOID' }[],
): { paid: number; pending: number; paidPercent: number } {
  const paidRaw = payments
    .filter((p) => p.status === 'PAID')
    .reduce((s, p) => s + (p.kind === 'REFUND' ? -p.amount : p.amount), 0)
  return {
    paid: round2(paidRaw),
    pending: round2(total - paidRaw),
    paidPercent: total <= 0 ? 0 : round2((paidRaw / total) * 100),
  }
}
