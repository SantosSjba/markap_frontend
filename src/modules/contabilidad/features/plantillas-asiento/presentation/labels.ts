import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'

/** Textos de ayuda «?» de plantillas de asiento. */
export const PLANTILLAS_HELP = {
  page: [
    { term: 'Plantilla', text: 'Modelo de asiento que se repite (planilla, depreciación, alquiler…). Al crear un asiento nuevo puede aplicarla y solo ajustar importes.' },
    { term: 'Importes sugeridos', text: 'Los importes son opcionales: si los deja en 0, el asiento se llena solo con las cuentas y usted escribe los montos.' },
    { term: 'Activa', text: 'Solo las plantillas activas aparecen al registrar un asiento.' },
  ] satisfies HelpTooltipItem[],
  name: 'Nombre con el que la elegirá al registrar un asiento (ej. «Planilla mensual»).',
  description: 'Glosa que se propone para el asiento al aplicar la plantilla. Puede editarla después.',
  isActive: 'Solo las plantillas activas se ofrecen en el formulario de asiento.',
  lines: 'Cuentas del asiento modelo. Use solo cuentas de movimiento. Cada línea va al Debe o al Haber, no a ambos.',
  account: 'Cuenta de movimiento del PCGE (las cuentas título no reciben asientos).',
  debit: 'Importe sugerido al Debe (en soles). Déjelo vacío si se definirá en cada asiento.',
  credit: 'Importe sugerido al Haber (en soles). Déjelo vacío si se definirá en cada asiento.',
  costCenter: 'Opcional: área o proyecto al que se asigna esta línea en los reportes por centro de costo.',
  lineDescription: 'Detalle opcional de la línea (ej. «Sueldos de administración»).',
  totals: 'Si la plantilla trae importes, Debe y Haber deberían coincidir para que el asiento se pueda publicar sin cambios.',
} as const

export const PLANTILLAS_COLUMN_HELP = {
  name: 'Nombre y glosa propuesta.',
  lines: 'Cantidad de líneas (cuentas) de la plantilla.',
  amount: 'Suma de los importes sugeridos al Debe. «Sin importes»: se completan en cada asiento.',
  status: 'Solo las activas aparecen al registrar asientos.',
} as const

export const PLANTILLAS_KPI_HELP = {
  total: 'Plantillas registradas.',
  active: 'Plantillas disponibles al registrar un asiento.',
  inactive: 'Plantillas ocultas al registrar asientos.',
  withAmounts: 'Plantillas que ya traen importes sugeridos.',
} as const
