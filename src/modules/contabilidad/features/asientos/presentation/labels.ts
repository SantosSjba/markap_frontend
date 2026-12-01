import type { RouteLocationRaw } from 'vue-router'
import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'
import {
  CONTABILIDAD_JOURNAL_ENTRY_KIND_LABELS,
  CONTABILIDAD_JOURNAL_SOURCE_TYPE_LABELS,
  CONTABILIDAD_JOURNAL_STATUS_LABELS,
  type ContabilidadJournalEntryListItemDTO,
} from '../domain/journal.types'

/** Textos de ayuda «?» de asientos y libro diario. */
export const ASIENTO_HELP = {
  page: [
    { term: 'Asiento', text: 'Registro de una operación con partida doble: lo que se carga en Debe debe ser igual a lo que se abona en Haber.' },
    { term: 'Borrador', text: 'Se puede editar o eliminar. No suma en reportes ni tiene número todavía.' },
    { term: 'Publicado', text: 'Registrado en el libro diario con su número correlativo. Ya no se edita: para corregirlo se revierte.' },
    { term: 'Revertido', text: 'Se anuló con un asiento espejo (mismas cuentas, Debe y Haber invertidos) con fecha propia.' },
  ] satisfies HelpTooltipItem[],
  entryKind:
    'Normal: operaciones del día a día. Ajuste: correcciones o provisiones al cierre del mes (depreciación, devengos). Apertura, cierre, destino y diferencia de cambio los genera el sistema al cerrar periodos.',
  entryDate: 'Debe caer dentro del periodo activo y el periodo debe estar abierto.',
  glosa:
    'Descripción breve de la operación que se verá en el libro diario y el PLE (ej. «Pago de alquiler de oficina octubre»).',
  template:
    'Carga cuentas, glosa e importes de una plantilla guardada. Puede modificar las líneas después de aplicarla.',
  account:
    'Solo cuentas de movimiento (el último nivel del plan). Las cuentas título (de 2 o 3 dígitos) agrupan y no reciben importes.',
  debitCredit:
    'Cada línea va en Debe o en Haber, no en ambos. El asiento se puede publicar cuando la suma del Debe es igual a la del Haber.',
  currency:
    'Si la operación es en moneda extranjera, elija la moneda, el importe y el tipo de cambio: el importe en soles se calcula solo (importe × TC).',
  exchangeRate:
    'Tipo de cambio SBS con 3 decimales. Activos, ventas y cobranzas usan el de compra; pasivos, compras, pagos e IGV, el de venta.',
  costCenter:
    'Área o proyecto al que se asigna el gasto o ingreso (ej. Administración, Obra 12). Permite ver reportes por centro de costo.',
  auxiliary: 'RUC y documento del tercero (cliente o proveedor) cuando la cuenta lleva control por tercero, como 12 o 42.',
  status: 'Borrador: editable. Publicado: en el libro diario. Revertido: anulado con un asiento espejo.',
  number: 'Correlativo del periodo. Se asigna al publicar; los borradores no tienen número.',
  reverseDate: 'Fecha del asiento de reversión. Su periodo debe estar abierto; si el mes original ya se cerró use una fecha del mes actual.',
  reverseReason: 'Queda en la glosa del asiento de reversión y en la auditoría.',
  source: 'Documento que generó el asiento automáticamente. Para corregirlo se anula el documento, no el asiento.',
} as const

export function journalStatusLabel(status: string, labels?: Record<string, string>): string {
  return (
    CONTABILIDAD_JOURNAL_STATUS_LABELS[status as keyof typeof CONTABILIDAD_JOURNAL_STATUS_LABELS] ??
    labels?.[status] ??
    'Otro estado'
  )
}

export function entryKindLabel(kind: string | null | undefined, labels?: Record<string, string>): string {
  if (!kind) return CONTABILIDAD_JOURNAL_ENTRY_KIND_LABELS.NORMAL!
  return labels?.[kind] ?? CONTABILIDAD_JOURNAL_ENTRY_KIND_LABELS[kind] ?? 'Otra clase'
}

export function sourceTypeLabel(type: string | null | undefined, labels?: Record<string, string>): string {
  if (!type) return 'Registro manual'
  return labels?.[type] ?? CONTABILIDAD_JOURNAL_SOURCE_TYPE_LABELS[type] ?? 'Documento'
}

/** «N° 15» o «Borrador» si aún no tiene correlativo. */
export function entryNumberLabel(entry: Pick<ContabilidadJournalEntryListItemDTO, 'entryNumber' | 'status'>): string {
  if (entry.status === 'DRAFT' || !entry.entryNumber) return 'Borrador'
  return `N° ${entry.entryNumber}`
}

const SOURCE_ROUTES: Record<string, string> = {
  SALES_INVOICE: '/contabilidad/ventas/facturas',
  SALES_CREDIT_NOTE: '/contabilidad/ventas/notas-credito',
  SALES_DEBIT_NOTE: '/contabilidad/ventas/notas-debito',
  SALES_COLLECTION: '/contabilidad/ventas/cobros',
  PURCHASE_INVOICE: '/contabilidad/compras/facturas',
  PURCHASE_CREDIT_NOTE: '/contabilidad/compras/notas-credito',
  PURCHASE_DEBIT_NOTE: '/contabilidad/compras/notas-debito',
  PURCHASE_PAYMENT: '/contabilidad/compras/pagos',
  TREASURY_MOVEMENT: '/contabilidad/tesoreria/movimientos',
  DETRACCION: '/contabilidad/tributos/detracciones',
  RETENTION: '/contabilidad/tributos/retenciones',
  PERCEPTION: '/contabilidad/tributos/percepciones',
  INVENTORY_MOVEMENT: '/contabilidad/inventario-permanente/movimientos',
  PERIOD_CLOSING: '/contabilidad/cierre-mensual',
  FX_REVALUATION: '/contabilidad/cierre-mensual',
}

/** Pantalla del documento de origen (listado con `?id=` del documento). */
export function sourceRoute(type: string | null | undefined, id: string | null | undefined): RouteLocationRaw | null {
  if (!type) return null
  // Comprobantes de venta tienen ficha propia.
  if (type === 'SALES_INVOICE' && id) return { path: `/contabilidad/ventas/comprobantes/${id}` }
  const path = SOURCE_ROUTES[type]
  if (!path) return null
  return id ? { path, query: { id } } : { path }
}
