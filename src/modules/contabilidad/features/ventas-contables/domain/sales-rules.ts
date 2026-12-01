/** Reglas puras de ventas contables (sin framework). */

/**
 * Tipo de comprobante por su serie: boletas B### / EB##; facturas F### / E### (contingencia).
 * null si la serie no lo indica.
 */
export function salesDocumentTypeFromNumber(fullNumber: string): 'BOLETA' | 'FACTURA' | null {
  const series = fullNumber.trim().toUpperCase().split('-')[0] ?? ''
  if (series.startsWith('B') || series.startsWith('EB')) return 'BOLETA'
  if (series.startsWith('F') || /^E\d/.test(series)) return 'FACTURA'
  return null
}

/**
 * Cobros de un tipo de comprobante (los KPIs de la pestaña de boletas no deben sumar los
 * cobros de facturas). Se reconoce por el comprobante listado o, si es de otro periodo,
 * por su serie.
 */
export function collectionsOfDocumentType<T extends { invoiceId: string; invoiceFullNumber: string }>(
  collections: readonly T[],
  documentType: string,
  knownInvoiceIds: ReadonlySet<string>,
): T[] {
  return collections.filter(
    (c) => knownInvoiceIds.has(c.invoiceId) || salesDocumentTypeFromNumber(c.invoiceFullNumber) === documentType,
  )
}

/** Orden estable de clientes: por nombre (sin tildes ni mayúsculas) y luego por documento. */
export function compareCustomers(
  a: { businessName: string; documentNumber?: string | null; ruc?: string | null },
  b: { businessName: string; documentNumber?: string | null; ruc?: string | null },
): number {
  const byName = a.businessName.localeCompare(b.businessName, 'es', { sensitivity: 'base' })
  if (byName) return byName
  return (a.documentNumber ?? a.ruc ?? '').localeCompare(b.documentNumber ?? b.ruc ?? '')
}
