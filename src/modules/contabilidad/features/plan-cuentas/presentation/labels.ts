import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'

/** Textos de ayuda «?» del plan de cuentas. */
export const PLAN_CUENTAS_HELP = {
  page: [
    { term: 'PCGE', text: 'Plan Contable General Empresarial: catálogo oficial de cuentas que usan las empresas en el Perú.' },
    { term: 'Cuenta título', text: 'Agrupa otras cuentas (ej. 10 Efectivo). No recibe asientos; su saldo es la suma de sus hijas.' },
    { term: 'Cuenta de movimiento', text: 'La última del árbol (ej. 1041 Cuentas corrientes operativas). Solo estas se usan en los asientos.' },
    { term: 'Versión', text: 'El plan es versionable: hoy rige el PCGE 2019; el PCGE 2026 será obligatorio desde el 01/01/2028.' },
  ] satisfies HelpTooltipItem[],
  code: 'Código PCGE de la cuenta: el de la cuenta padre más un dígito (ej. 104 → 1041). Solo números, máximo 8 dígitos.',
  codeFrozen: 'La cuenta ya tiene asientos registrados. Cambiar su código, tipo o condición de movimiento alteraría los saldos y reportes ya emitidos, por eso quedan bloqueados.',
  name: 'Nombre que verá en asientos, libros y reportes. Puede cambiarlo aunque la cuenta tenga movimientos.',
  type: 'Elemento del PCGE al que pertenece (activo, pasivo, patrimonio, gasto, ingreso…). Define en qué estado financiero aparece y su naturaleza. Las subcuentas heredan el tipo de su cuenta padre.',
  typeInherited: 'Las subcuentas heredan el tipo de la cuenta padre; no se puede elegir uno distinto.',
  nature: 'Deudora: aumenta con el Debe (activos, gastos). Acreedora: aumenta con el Haber (pasivos, patrimonio, ingresos).',
  isMovement: 'Márquela si esta cuenta recibirá asientos. Déjela sin marcar si será una cuenta título que agrupará subcuentas. Una cuenta de movimiento no puede tener hijas.',
  analyticalDestination: 'Solo para gastos del elemento 6: cuenta 9x (contabilidad analítica) a la que se destina el gasto por función (ej. 94 Gastos administrativos, 95 Gastos de ventas). Se usa en el asiento de destino del cierre anual con la 79 como contrapartida.',
  sortOrder: 'Posición entre las cuentas hermanas cuando se muestran en el árbol. Número menor = más arriba.',
  isActive: 'Una cuenta inactiva no se puede usar en asientos nuevos, pero conserva su historial.',
  importPcge: 'Agrega las cuentas oficiales del PCGE 2019 de las clases elegidas. No duplica ni cambia las cuentas que ya existen.',
} as const

export const PLAN_CUENTAS_COLUMN_HELP = {
  account: 'Código PCGE y nombre. En vista de árbol, use la flecha para ver las subcuentas.',
  type: 'Elemento del PCGE: define en qué estado financiero aparece la cuenta.',
  nature: 'Deudora: aumenta con el Debe. Acreedora: aumenta con el Haber.',
  kind: 'Título: agrupa cuentas y no recibe asientos. Movimiento: se usa en los asientos.',
  origin: 'Sistema: cuenta oficial del PCGE. Propia: creada por la empresa.',
  status: 'Con movimientos: ya tiene asientos y algunos datos quedan bloqueados.',
} as const

export const PLAN_CUENTAS_KPI_HELP = {
  total: 'Cuentas activas del plan (títulos y de movimiento).',
  movement: 'Cuentas activas que pueden recibir asientos.',
  withMovements: 'Cuentas que ya tienen asientos registrados: su código, tipo y condición de movimiento no se pueden cambiar.',
  inactive: 'Cuentas desactivadas: no aparecen al registrar asientos. Active «Mostrar inactivas» para verlas.',
} as const
