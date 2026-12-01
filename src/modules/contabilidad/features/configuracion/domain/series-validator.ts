/**
 * Validación de series SUNAT de comprobantes electrónicos.
 * Formato: 4 caracteres alfanuméricos en mayúsculas. Facturas y sus notas empiezan con «F»;
 * boletas y sus notas con «B» (ej. F001, FC01, B001, BC01).
 */

const BOLETA_KEYS = new Set(['SALES_RECEIPT', 'SALES_RECEIPT_CREDIT_NOTE', 'SALES_RECEIPT_DEBIT_NOTE'])

/** Letra inicial exigida para la serie de cada tipo de comprobante. */
export function expectedSeriesPrefix(seriesKey: string): 'F' | 'B' {
  return BOLETA_KEYS.has(seriesKey) ? 'B' : 'F'
}

export function normalizeSeries(value: string): string {
  return value.trim().toUpperCase()
}

/** Mensaje de error en español o `null` si la serie es válida. */
export function validateDocumentSeries(seriesKey: string, value: string): string | null {
  const series = normalizeSeries(value)
  if (!series) return 'La serie es obligatoria.'
  if (!/^[A-Z0-9]{4}$/.test(series)) return 'Use 4 caracteres: letras y números (ej. F001).'
  const prefix = expectedSeriesPrefix(seriesKey)
  if (!series.startsWith(prefix)) {
    return prefix === 'F'
      ? 'Las facturas y sus notas usan series que empiezan con F (ej. F001, FC01).'
      : 'Las boletas y sus notas usan series que empiezan con B (ej. B001, BC01).'
  }
  return null
}

/** Vista previa del siguiente número: serie-correlativo con ceros a la izquierda. */
export function previewNextNumber(series: string, lastNumber: number, padLength: number): string {
  const next = Math.max(0, Math.floor(lastNumber || 0)) + 1
  const pad = Math.min(Math.max(Math.floor(padLength || 8), 1), 8)
  return `${normalizeSeries(series)}-${String(next).padStart(pad, '0')}`
}
