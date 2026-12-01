import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'

/** Textos de ayuda «?» de centros de costo. */
export const CENTROS_COSTO_HELP = {
  page: [
    { term: 'Centro de costo', text: 'Área, proyecto u obra a la que se asignan gastos e ingresos (ej. Administración, Ventas, Obra Miraflores).' },
    { term: 'En los asientos', text: 'Cada línea del asiento puede llevar un centro de costo. Así puede ver cuánto gastó cada área o proyecto en el balance de comprobación por centro.' },
    { term: 'Jerarquía', text: 'Un centro puede depender de otro (ej. Obra 1 dentro de Proyectos) para agrupar los reportes.' },
  ] satisfies HelpTooltipItem[],
  code: 'Código corto para identificarlo en los asientos (2 a 12 letras, números, guion o guion bajo). Ej. ADM, VEN, OBRA-01.',
  name: 'Nombre que se ve al elegir el centro en una línea de asiento y en los reportes.',
  parent: 'Opcional: centro del que depende. Sirve para agrupar centros en los reportes (ej. todas las obras dentro de «Proyectos»).',
  isActive: 'Un centro inactivo no se puede elegir en asientos nuevos, pero conserva su historial. Para desactivar un centro primero desactive sus hijos.',
  defaults: 'Crea los centros de costo básicos (administración, ventas, producción…) para empezar a trabajar. Solo está disponible si aún no hay ninguno.',
} as const

export const CENTROS_COSTO_COLUMN_HELP = {
  center: 'Código y nombre. Los centros que dependen de otro se muestran con sangría.',
  parent: 'Centro del que depende, si tiene uno.',
  status: 'Inactivo: ya no se puede elegir en asientos nuevos.',
} as const

export const CENTROS_COSTO_KPI_HELP = {
  total: 'Centros de costo registrados (activos e inactivos).',
  active: 'Centros que se pueden elegir en las líneas de asiento.',
  roots: 'Centros principales: no dependen de otro centro.',
  inactive: 'Centros desactivados: conservan su historial pero no se usan en asientos nuevos.',
} as const
