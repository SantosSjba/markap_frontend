export function formatQty(qty: number | null | undefined, unit?: string): string {
  if (qty == null || Number.isNaN(qty)) return '—'
  const n = Number(qty)
  const formatted =
    n % 1 === 0
      ? n.toLocaleString('es-PE')
      : n.toLocaleString('es-PE', { maximumFractionDigits: 4 })
  return unit ? `${formatted} ${unit}` : formatted
}

export const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  IN: 'Ingreso',
  OUT: 'Salida',
  ADJUST: 'Ajuste',
}

export const SOURCE_TYPE_LABELS: Record<string, string> = {
  MANUAL: 'Manual',
  ADJUSTMENT: 'Ajuste de inventario',
  PURCHASE_RECEIPT: 'Recepción de compra',
  WORK_ORDER: 'Orden de trabajo',
  RETURN: 'Devolución de OT',
}

export const SOURCE_TYPE_OPTIONS = Object.entries(SOURCE_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}))
