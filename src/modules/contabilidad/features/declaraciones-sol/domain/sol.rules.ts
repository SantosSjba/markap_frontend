import { SOL_DECLARATION_STATUS } from './sol.types'

/**
 * Estados visibles de una declaración. MARKAP no presenta declaraciones a SUNAT:
 * un envío de prueba (o un registro antiguo marcado «aceptado» por el simulador)
 * se muestra siempre como «Simulado».
 */
export const SOL_STATUS_LABELS: Record<string, string> = {
  PREPARED: 'Paquete preparado',
  MANUAL_PENDING: 'Pendiente de carga manual en SOL',
  SUBMITTED: 'Simulado',
  SIMULATED: 'Simulado',
  ACCEPTED: 'Simulado',
  REJECTED: 'Rechazado',
}

export function solStatusLabel(status: string): string {
  return SOL_STATUS_LABELS[status] ?? 'Paquete preparado'
}

export function solStatusVariant(status: string): 'success' | 'warning' | 'neutral' | 'error' | 'info' {
  if (status === SOL_DECLARATION_STATUS.REJECTED) return 'error'
  if (status === SOL_DECLARATION_STATUS.MANUAL_PENDING) return 'warning'
  if (
    status === SOL_DECLARATION_STATUS.SIMULATED ||
    status === SOL_DECLARATION_STATUS.SUBMITTED ||
    status === SOL_DECLARATION_STATUS.ACCEPTED
  )
    return 'info'
  return 'neutral'
}

/** Código HTTP de un error de API (axios u objeto similar); null si no hay respuesta. */
export function httpStatusOf(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null
  const response = (error as { response?: { status?: unknown } }).response
  return typeof response?.status === 'number' ? response.status : null
}

/** 422 al guardar un secreto = el servidor no tiene CONTABILIDAD_SECRETS_KEY (no puede cifrar). */
export function isSecretsKeyMissing(error: unknown): boolean {
  return httpStatusOf(error) === 422
}
