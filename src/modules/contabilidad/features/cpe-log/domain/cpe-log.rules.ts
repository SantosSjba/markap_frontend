import { cpeDeadlineState, cpeSendDeadline, type CpeDeadlineState } from '../../facturacion-electronica/domain/cpe.rules'
import type { ContabilidadCpeLogDTO } from './cpe-log.types'

/** Estado visible agrupado: Simulado, Aceptado, Rechazado o Pendiente (nunca «Aceptado SUNAT» si fue simulado). */
export type CpeLogStatusGroup = 'SIMULATED' | 'ACCEPTED' | 'REJECTED' | 'PENDING' | 'VOIDED'

export function cpeLogStatusGroup(log: { sunatStatus: string; isSimulated?: boolean }): CpeLogStatusGroup {
  if (log.isSimulated || log.sunatStatus === 'SIMULATED') return 'SIMULATED'
  if (log.sunatStatus === 'ACCEPTED' || log.sunatStatus === 'OBSERVED') return 'ACCEPTED'
  if (log.sunatStatus === 'REJECTED') return 'REJECTED'
  if (log.sunatStatus === 'VOIDED') return 'VOIDED'
  return 'PENDING'
}

export const CPE_LOG_STATUS_LABELS: Record<CpeLogStatusGroup, string> = {
  SIMULATED: 'Simulado',
  ACCEPTED: 'Aceptado',
  REJECTED: 'Rechazado',
  PENDING: 'Pendiente',
  VOIDED: 'Dado de baja',
}

/** Respuesta visible: «código — mensaje» de SUNAT/OSE, o la referencia del CDR / notas. */
export function cpeLogResponse(
  log: Pick<ContabilidadCpeLogDTO, 'sunatResponseCode' | 'sunatResponseMessage' | 'cdrReference' | 'notes'>,
): string {
  if (log.sunatResponseMessage) {
    return log.sunatResponseCode ? `${log.sunatResponseCode} — ${log.sunatResponseMessage}` : log.sunatResponseMessage
  }
  return log.cdrReference ?? log.notes ?? ''
}

/** Plazo: el que calcula el backend (sendDeadline); solo los registros manuales sin plazo usan emisión (o registro) + días del tipo. */
export function cpeLogDeadline(log: ContabilidadCpeLogDTO): string | null {
  if (log.sendDeadline) return log.sendDeadline.slice(0, 10)
  return cpeSendDeadline(log.documentKind, log.issueDate ?? log.createdAt.slice(0, 10))
}

export function cpeLogDeadlineState(log: ContabilidadCpeLogDTO, today: string): CpeDeadlineState {
  const group = cpeLogStatusGroup(log)
  const status = group === 'ACCEPTED' ? 'ACCEPTED' : group === 'VOIDED' ? 'VOIDED' : log.sunatStatus
  return cpeDeadlineState(status, cpeLogDeadline(log), today)
}

export interface CpeLogTotals {
  total: number
  simulated: number
  accepted: number
  rejected: number
  pending: number
  overdue: number
}

export function summarizeCpeLogs(logs: readonly ContabilidadCpeLogDTO[], today: string): CpeLogTotals {
  const t: CpeLogTotals = { total: 0, simulated: 0, accepted: 0, rejected: 0, pending: 0, overdue: 0 }
  for (const log of logs) {
    t.total++
    const g = cpeLogStatusGroup(log)
    if (g === 'SIMULATED') t.simulated++
    else if (g === 'ACCEPTED') t.accepted++
    else if (g === 'REJECTED') t.rejected++
    else if (g === 'PENDING') t.pending++
    if (cpeLogDeadlineState(log, today) === 'overdue') t.overdue++
  }
  return t
}

/** «Consultar estado»: envíos reales pendientes (o rechazados) de un documento o baja. */
export function canRefreshCpeStatus(
  log: Pick<ContabilidadCpeLogDTO, 'sunatStatus' | 'isSimulated' | 'documentKind' | 'providerCode' | 'sourceType'>,
): boolean {
  if (log.isSimulated || log.sunatStatus === 'SIMULATED') return false
  if (!log.providerCode || log.providerCode === 'MOCK') return false
  if (log.documentKind === 'RESUMEN_DIARIO' || log.documentKind === 'OTRO') return false
  return log.sunatStatus === 'SENT' || log.sunatStatus === 'REJECTED'
}

export interface CpeLogLink {
  label: string
  href: string
  icon: string
}

/** Enlaces del proveedor (PDF, XML firmado, CDR) que trae el registro. */
export function cpeLogLinks(log: Pick<ContabilidadCpeLogDTO, 'pdfUrl' | 'xmlUrl' | 'cdrUrl'>): CpeLogLink[] {
  const links: CpeLogLink[] = []
  if (log.pdfUrl) links.push({ label: 'PDF', href: log.pdfUrl, icon: 'lucide:file-text' })
  if (log.xmlUrl) links.push({ label: 'XML firmado', href: log.xmlUrl, icon: 'lucide:file-code' })
  if (log.cdrUrl) links.push({ label: 'CDR', href: log.cdrUrl, icon: 'lucide:file-check' })
  return links.filter((l) => /^https:\/\//i.test(l.href))
}
