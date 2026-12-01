import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'
import type { ClosingCheckStatus, ClosingPlanEntryKind } from '../domain/closing.types'

/** Ayuda «?» del cierre de periodos. */
export const CIERRE_HELP = {
  page: [
    { term: 'Cierre mensual', text: 'Bloquea el mes: ya no se registran, editan ni revierten asientos con fecha en él. No genera asientos.' },
    { term: 'Cierre anual (diciembre)', text: 'Además del bloqueo, genera los asientos de destino (9x → 79), cancela cuentas de gestión contra la 89, traslada el resultado a la 59 y abre el año siguiente.' },
    { term: 'Reapertura', text: 'Solo con motivo, en orden (del último cerrado hacia atrás) y queda en la auditoría.' },
  ] satisfies HelpTooltipItem[],
  checklist:
    'Validaciones antes de cerrar. Los puntos en rojo impiden el cierre; los ámbar son avisos que conviene revisar.',
  fx: 'Los saldos en moneda extranjera se actualizan al tipo de cambio del último día del mes: activos al TC de compra y pasivos al de venta. La pérdida va a la cuenta 676 y la ganancia a la 776.',
  revalueFx: 'Registra el asiento de diferencia de cambio (676/776) justo antes de cerrar el periodo.',
  annual:
    'En diciembre el cierre genera los asientos del ejercicio: destino (gastos 6x a 9x contra 79), cierre de cuentas de resultados contra la 89, resultado del ejercicio a la 59 y asiento de apertura del año siguiente. Si se reabre diciembre, estos asientos se revierten.',
  autoClose: 'Los meses se cierran en orden. Los anteriores abiertos y sin asientos se cierran junto con este; uno anterior abierto con asientos impide el cierre hasta que se cierre primero.',
  reopenReason: 'Explique por qué se reabre (mínimo 10 caracteres). Queda registrado en la auditoría y en el periodo.',
  rateSide: 'Compra para activos (lo que se tiene en moneda extranjera) y venta para pasivos (lo que se debe).',
} as const

/** Ayuda por punto del checklist (id del backend). */
export const CHECK_HELP: Record<string, string> = {
  period_open: 'Solo se cierran periodos abiertos.',
  sequential_order: 'Los meses se cierran en orden: el mes anterior con asientos debe estar cerrado.',
  no_draft_entries: 'Los borradores no cuentan en reportes. Publíquelos o elimínelos antes de cerrar.',
  no_unbalanced: 'Todo asiento publicado debe tener Debe = Haber.',
  trial_balance: 'La suma de saldos deudores y acreedores del balance de comprobación debe ser igual.',
  bank_reconciliation: 'Las conciliaciones bancarias del mes deberían estar cerradas sin diferencias.',
  fx_revaluation: 'Diferencia de cambio pendiente de registrar sobre saldos en moneda extranjera.',
  annual_close: 'Asientos del cierre del ejercicio y apertura del año siguiente (solo diciembre).',
}

export const CHECK_STATUS_META: Record<ClosingCheckStatus, { label: string; icon: string; variant: 'success' | 'warning' | 'error' }> = {
  ok: { label: 'Correcto', icon: 'lucide:check-circle-2', variant: 'success' },
  warning: { label: 'Revisar', icon: 'lucide:alert-triangle', variant: 'warning' },
  error: { label: 'Bloquea', icon: 'lucide:x-circle', variant: 'error' },
}

export const CLOSING_ENTRY_KIND_LABELS: Record<ClosingPlanEntryKind | string, string> = {
  DESTINO: 'Destino',
  CIERRE: 'Cierre',
  APERTURA: 'Apertura',
}

export const PERIOD_STATUS_LABELS: Record<string, string> = { OPEN: 'Abierto', CLOSED: 'Cerrado' }

export function periodStatusLabel(status: string | null | undefined): string {
  return (status && PERIOD_STATUS_LABELS[status]) || 'Sin estado'
}
