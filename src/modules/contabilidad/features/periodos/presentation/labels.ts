import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'

/** Ayuda «?» de periodos contables. */
export const PERIOD_HELP = {
  page: [
    { term: 'Periodo', text: 'Cada mes del ejercicio. Los asientos se registran en el periodo de su fecha.' },
    { term: 'Abierto', text: 'Acepta asientos nuevos, ediciones de borradores y reversiones.' },
    { term: 'Cerrado', text: 'Bloqueado. Se cierra desde «Cierre de periodo», que valida el checklist antes de bloquear.' },
    { term: 'Reabrir', text: 'Exige un motivo de al menos 10 caracteres, se hace en orden (del último cerrado) y queda en la auditoría.' },
  ] satisfies HelpTooltipItem[],
  year: 'Los periodos de un año no se crean solos: use «Crear año» para generar los 12 meses abiertos.',
  status: 'Abierto: acepta asientos. Cerrado: bloqueado hasta reabrirlo con motivo.',
  reopen: 'Fecha y motivo de la última reapertura del periodo.',
  annual:
    'El cierre de diciembre también cierra el ejercicio: genera los asientos de destino, cierre de cuentas de resultados (89 → 59) y la apertura del año siguiente. Cree antes los periodos del año siguiente.',
} as const
