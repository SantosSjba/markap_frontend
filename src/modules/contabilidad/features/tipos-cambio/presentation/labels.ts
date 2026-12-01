import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'

/** Textos de ayuda «?» de tipos de cambio. */
export const TIPOS_CAMBIO_HELP = {
  page: [
    { term: 'Tipo de cambio', text: 'Valor en soles de una unidad de moneda extranjera, publicado por la SBS con 3 decimales.' },
    { term: 'Compra', text: 'Se usa para activos, ventas y cobranzas en moneda extranjera (lo que el banco le pagaría por sus dólares).' },
    { term: 'Venta', text: 'Se usa para pasivos, compras, pagos e IGV en moneda extranjera (lo que le costaría comprar dólares).' },
    { term: 'Al cierre', text: 'Los activos en moneda extranjera se valorizan al TC compra y los pasivos al TC venta; la diferencia va a 676 (pérdida) o 776 (ganancia).' },
    { term: 'Sin publicación', text: 'Si no hay tipo de cambio para un día (feriado, fin de semana), se usa el último publicado antes de esa fecha.' },
  ] satisfies HelpTooltipItem[],
  rateDate: 'Fecha de publicación del tipo de cambio. Los documentos de esa fecha lo usarán; si un día no tiene registro, se toma el último anterior.',
  currency: 'Moneda extranjera cuyo valor en soles registra.',
  buyRate: 'TC compra (3 decimales). Se usa para activos, ventas y cobranzas en moneda extranjera. Debe ser menor o igual al de venta.',
  sellRate: 'TC venta (3 decimales). Se usa para pasivos, compras, pagos e IGV en moneda extranjera.',
  source: 'De dónde tomó el dato. Lo recomendable es la publicación de la SBS.',
  resolve: 'Consulte qué tipo de cambio usará el sistema para una fecha y tipo de operación, incluido el respaldo al último publicado.',
  nature: 'Tipo de operación: activos, ventas y cobranzas usan TC compra; pasivos, compras, pagos e IGV usan TC venta.',
} as const

export const TIPOS_CAMBIO_COLUMN_HELP = {
  rateDate: 'Fecha de publicación (dd/mm/aaaa).',
  buyRate: 'Para activos, ventas y cobranzas.',
  sellRate: 'Para pasivos, compras, pagos e IGV.',
  source: 'Origen del dato: SBS, SUNAT o manual.',
} as const

export const TIPOS_CAMBIO_KPI_HELP = {
  buy: 'TC compra de la publicación más reciente del rango y moneda elegidos.',
  sell: 'TC venta de la publicación más reciente del rango y moneda elegidos.',
  date: 'Fecha de la publicación más reciente. Si es antigua, registre el tipo de cambio del día.',
  count: 'Publicaciones registradas en el rango de fechas elegido.',
} as const
