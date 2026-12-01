import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'

/** Indicadores del inicio (claves de `contabilidad-reports/dashboard`). */
export interface DashboardKpiDef {
  key: string
  title: string
  icon: string
  help: string
  subtitle?: string
  /** Saldo a la fecha de corte (último día del periodo) en lugar de movimiento del mes. */
  balance?: boolean
}

export const DASHBOARD_KPIS: DashboardKpiDef[] = [
  { key: 'net_income', title: 'Resultado del mes', icon: 'lucide:trending-up', subtitle: 'ingresos − gastos', help: 'Ingresos menos gastos con asientos publicados en el mes. Positivo es utilidad; negativo, pérdida.' },
  { key: 'net_income_ytd', title: 'Resultado del año', icon: 'lucide:calendar-range', subtitle: 'acumulado al mes', help: 'Resultado acumulado desde enero hasta el periodo activo.' },
  { key: 'cash_bank', title: 'Caja y bancos', icon: 'lucide:landmark', balance: true, help: 'Saldo de la cuenta 10 (caja, cuentas corrientes y ahorros) al último día del periodo, en soles.' },
  { key: 'cxc', title: 'Por cobrar', icon: 'lucide:hand-coins', balance: true, help: 'Saldo de facturas por cobrar a clientes (cuenta 12) al cierre del periodo. Un saldo negativo indica anticipos.' },
  { key: 'cxp', title: 'Por pagar', icon: 'lucide:credit-card', balance: true, help: 'Saldo de facturas por pagar a proveedores (cuenta 42) al cierre del periodo.' },
  {
    key: 'igv_balance',
    title: 'IGV del periodo por pagar',
    icon: 'lucide:percent',
    help: 'Resultado de la liquidación de IGV del mes (PDT 621): débito fiscal neto − crédito fiscal − saldo a favor anterior − percepciones y retenciones sufridas. Negativo: saldo a favor que pasa al mes siguiente. No es el saldo contable de las cuentas 40111/40112. Detalle en Tributos › IGV.',
  },
  { key: 'liquidity', title: 'Liquidez', icon: 'lucide:droplets', balance: true, help: 'Activo corriente entre pasivo corriente. Mayor a 1 indica que puede cubrir sus deudas de corto plazo.' },
  { key: 'posted_entries', title: 'Asientos publicados', icon: 'lucide:book-check', subtitle: 'en el periodo', help: 'Asientos registrados en el libro diario del periodo (sin borradores).' },
]

export const HOME_HELP: HelpTooltipItem[] = [
  { term: 'Periodo activo', text: 'El mes con el que trabaja: se cambia en la barra superior («Cambiar en configuración»).' },
  { term: 'Saldos al cierre', text: 'Caja, cuentas por cobrar y por pagar y liquidez son saldos acumulados al último día del periodo.' },
  { term: 'IGV del periodo', text: 'Importe a pagar según la liquidación mensual de IGV (no el saldo acumulado de la cuenta 40111).' },
  { term: 'Resultados', text: 'El resultado del mes y del año suman solo asientos publicados (los borradores no cuentan).' },
]
