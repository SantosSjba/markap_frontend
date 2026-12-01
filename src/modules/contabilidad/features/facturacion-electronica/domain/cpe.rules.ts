import { CPE_ELECTRONIC_STATUS, CPE_PROVIDER, type CpeProviderCapabilities } from './cpe.types'

/**
 * Plazos de envío de CPE (días calendario contados desde el día siguiente a la emisión):
 * facturas y sus notas 3 días; boletas (individual o resumen diario) y comunicaciones de baja 7 días.
 */
export const CPE_DEADLINE_DAYS: Record<string, number> = {
  FACTURA: 3,
  NOTA_CREDITO: 3,
  NOTA_DEBITO: 3,
  BOLETA: 7,
  RESUMEN_DIARIO: 7,
  COMUNICACION_BAJA: 7,
}

/** Desde el 01/01/2027 cada nota de crédito/débito modifica un solo comprobante (RS 048-2026 / 143-2026). */
export const CPE_SINGLE_REFERENCE_FROM = '2027-01-01'

export function addDaysIso(isoDate: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = isoDate.slice(0, 10).split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

/** Fecha límite (AAAA-MM-DD) o null si el tipo no tiene plazo conocido. */
export function cpeSendDeadline(documentKind: string, issueDate: string | null | undefined): string | null {
  const days = CPE_DEADLINE_DAYS[documentKind]
  if (!days || !issueDate) return null
  return addDaysIso(issueDate, days)
}

/** Estados que ya no necesitan envío (aceptado, observado, dado de baja). */
export function isCpeSettled(status: string): boolean {
  return (
    status === CPE_ELECTRONIC_STATUS.ACCEPTED ||
    status === CPE_ELECTRONIC_STATUS.OBSERVED ||
    status === CPE_ELECTRONIC_STATUS.VOIDED
  )
}

export type CpeDeadlineState = 'settled' | 'overdue' | 'due-today' | 'on-time' | 'none'

/** Situación del plazo. Un «Simulado» no fue enviado a SUNAT: sigue corriendo el plazo. */
export function cpeDeadlineState(status: string, deadline: string | null, today: string): CpeDeadlineState {
  if (isCpeSettled(status)) return 'settled'
  if (!deadline) return 'none'
  const t = today.slice(0, 10)
  const d = deadline.slice(0, 10)
  if (t > d) return 'overdue'
  if (t === d) return 'due-today'
  return 'on-time'
}

/** El simulador está prohibido en producción ('' si la configuración es válida). */
export function validateProviderEnvironment(providerCode: string, useSandbox: boolean): string {
  if (providerCode === CPE_PROVIDER.MOCK && !useSandbox)
    return 'El simulador no envía nada a SUNAT: no puede usarse en modo producción. Elija un proveedor real o el modo de pruebas.'
  return ''
}

/** Desde 2027 una NC/ND debe referirse a un único comprobante. */
export function requiresSingleReference(issueDate: string): boolean {
  return issueDate.slice(0, 10) >= CPE_SINGLE_REFERENCE_FROM
}

/** Días restantes para la baja de una factura (7 días); negativo si ya venció. */
export function daysLeftToVoid(issueDate: string, today: string): number {
  const deadline = addDaysIso(issueDate, CPE_DEADLINE_DAYS.COMUNICACION_BAJA ?? 7)
  const ms = Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today.slice(0, 10)}T00:00:00Z`)
  return Math.round(ms / 86_400_000)
}

/** Estados de envío que ya cuentan como emitidos (no se vuelve a emitir la nota). */
const CPE_EMITTED_STATUSES = new Set(['SENT', 'SIMULATED', 'ACCEPTED', 'OBSERVED', 'VOIDED'])

/** Una nota se puede emitir si está vigente y aún no tiene envío (o fue rechazada). */
export function isCpeNoteEmittable(note: { status: string; electronicStatus?: string | null }): boolean {
  if (note.status === 'CANCELLED') return false
  return !note.electronicStatus || !CPE_EMITTED_STATUSES.has(note.electronicStatus)
}

export type CpeEmissionMode = 'SIMULATED' | 'REAL_TEST' | 'REAL_PRODUCTION'

/** Modo de emisión para el aviso de la pantalla: simulado, real en pruebas o real en producción. */
export function cpeEmissionMode(config: { providerCode: string; useSandbox: boolean }): CpeEmissionMode {
  if (config.providerCode === CPE_PROVIDER.MOCK) return 'SIMULATED'
  return config.useSandbox ? 'REAL_TEST' : 'REAL_PRODUCTION'
}

const SIMULATED_CAPABILITIES: CpeProviderCapabilities = {
  requiresCredentials: false,
  usesDailySummary: true,
  voidsBoletas: false,
  supportsStatusQuery: false,
}

/** Capacidades del proveedor (las declara el backend); por defecto, las del simulador. */
export function cpeProviderCapabilities(
  providers: readonly { code: string; capabilities: CpeProviderCapabilities }[] | undefined,
  providerCode: string | undefined,
): CpeProviderCapabilities {
  return providers?.find((p) => p.code === providerCode)?.capabilities ?? SIMULATED_CAPABILITIES
}

/** La RUTA debe ser https y sin espacios ('' si es válida). */
export function validateProviderUrl(url: string): string {
  const value = url.trim()
  if (!value) return 'Ingrese la RUTA que entrega el proveedor'
  if (!/^https:\/\/\S+$/i.test(value)) return 'La RUTA debe empezar con https:// y no tener espacios'
  return ''
}

/**
 * ¿Hay que ingresar el TOKEN? Al elegir otro proveedor o cambiar de ambiente
 * (Nubefact entrega credenciales distintas para pruebas y producción), si no hay
 * token guardado o si debe reingresarse.
 */
export function requiresNewProviderToken(
  saved: { providerCode: string; useSandbox: boolean; hasApiToken: boolean; secretReentryRequired?: boolean } | null,
  next: { providerCode: string; useSandbox: boolean },
): boolean {
  if (next.providerCode === CPE_PROVIDER.MOCK) return false
  if (!saved) return true
  if (saved.providerCode !== next.providerCode || saved.useSandbox !== next.useSandbox) return true
  return !saved.hasApiToken || Boolean(saved.secretReentryRequired)
}
