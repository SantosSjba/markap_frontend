import type { CashFlowActivity, FinancialReportCompare } from './financial.types'

/** Etiquetas y ayudas («?») de los reportes financieros. */

/** Término y explicación (misma forma que los ítems de HelpTooltip). */
export interface ReportHelpItem {
  term: string
  text: string
}

export const REPORT_COMPARE_OPTIONS: { value: FinancialReportCompare; label: string }[] = [
  { value: 'PRIOR_PERIOD', label: 'Vs. periodo anterior' },
  { value: 'PRIOR_YEAR', label: 'Vs. mismo periodo del año anterior' },
  { value: 'NONE', label: 'Sin comparar' },
]

export const REPORT_TOOLBAR_HELP: ReportHelpItem[] = [
  { term: 'Por mes', text: 'Solo los movimientos del mes elegido. El balance muestra los saldos al último día del mes.' },
  {
    term: 'Por año',
    text: 'Acumulado del año (enero hasta el mes del periodo activo; para años anteriores, hasta diciembre).',
  },
  { term: 'Rango de fechas', text: 'Movimientos entre las dos fechas; el balance muestra los saldos a la fecha final.' },
  { term: 'Todo', text: 'Desde el primer asiento registrado hasta hoy.' },
  {
    term: 'Comparar',
    text: 'Agrega una columna con el periodo anterior (el mes o rango inmediatamente anterior) o con el mismo periodo del año pasado.',
  },
  { term: 'Empresa', text: 'Cada RUC lleva su propia contabilidad: los reportes nunca mezclan empresas.' },
]

/** Ayuda de cada fila del estado de resultados (subtotales y rubros que suelen generar dudas). */
export const INCOME_ROW_HELP: Record<string, string> = {
  VENTAS_NETAS: 'Ventas de mercaderías, productos y servicios (cuentas 70 y 74), neto de descuentos y devoluciones.',
  COSTO_VENTAS:
    'Costo de lo vendido: compras, variación de existencias y costo de ventas (60, 61, 69), menos la producción almacenada (71–73).',
  UTILIDAD_BRUTA: 'Ventas netas − costo de ventas.',
  GASTOS_OPERATIVOS:
    'Suma de los gastos de la operación (personal, servicios, tributos, depreciación…) más los otros ingresos de gestión.',
  UTILIDAD_OPERATIVA: 'Utilidad bruta − gastos operativos. Mide el resultado del negocio antes de lo financiero.',
  OTROS_TOTAL: 'Ingresos y gastos financieros, diferencia de cambio y otros ingresos o gastos no operativos.',
  RESULTADO_ANTES_IMPUESTOS: 'Utilidad operativa ± otros ingresos y gastos, antes del impuesto a la renta.',
  IMPUESTO_RENTA: 'Impuesto a la renta del ejercicio (cuenta 88).',
  RESULTADO_NETO: 'Resultado antes de impuestos − impuesto a la renta. Es la utilidad (o pérdida) del periodo.',
  GASTOS_VENTA: 'Gastos con destino a ventas (cuenta 95 en la contabilidad analítica).',
  GASTOS_ADMINISTRACION:
    'Gastos con destino a administración (cuenta 94) o, si la cuenta de gasto no tiene destino, se presentan aquí.',
  DIFERENCIA_CAMBIO: 'Ganancia (776) menos pérdida (676) por diferencia de cambio.',
}

export const INCOME_FORMAT_HELP: ReportHelpItem[] = [
  { term: 'Por naturaleza', text: 'Agrupa los gastos según su tipo: personal, servicios de terceros, tributos, depreciación…' },
  {
    term: 'Por función',
    text: 'Agrupa los gastos según su destino (ventas, administración, financieros), según la cuenta 9 configurada en cada cuenta de gasto.',
  },
  { term: 'Signos', text: 'Los costos y gastos se muestran entre paréntesis porque reducen el resultado.' },
]

export const CASH_FLOW_SECTION_HELP: Record<CashFlowActivity, string> = {
  OPERATING: 'Efectivo que genera o consume el negocio en su día a día: cobros a clientes, pagos a proveedores, personal y tributos.',
  INVESTING: 'Compra o venta de activos de largo plazo: inmuebles, maquinaria, intangibles e inversiones.',
  FINANCING: 'Préstamos recibidos o pagados, aportes de capital y dividendos.',
}

export const CASH_FLOW_METHOD_HELP: ReportHelpItem[] = [
  {
    term: 'Método indirecto',
    text: 'Parte del resultado del periodo y lo ajusta por partidas que no mueven efectivo y por la variación de cuentas por cobrar, existencias y cuentas por pagar.',
  },
  { term: 'Método directo', text: 'Muestra los cobros y pagos reales de caja y bancos, agrupados por concepto.' },
  {
    term: 'Cuadre',
    text: 'Saldo inicial de efectivo + variación del periodo debe ser igual al saldo final de las cuentas de caja y bancos (cuenta 10).',
  },
]

export const BALANCE_HELP: ReportHelpItem[] = [
  { term: 'Corriente', text: 'Activos que se convierten en efectivo, y deudas que se pagan, dentro de los próximos 12 meses.' },
  { term: 'No corriente', text: 'Activos de largo plazo (inmuebles, maquinaria, intangibles) y deudas a más de 12 meses.' },
  {
    term: 'Cuadre',
    text: 'Activo = Pasivo + Patrimonio. Si no cuadra, revise asientos descuadrados o cuentas sin tipo en el plan de cuentas.',
  },
]

export const EQUITY_LINE_HELP: Record<string, string> = {
  __prior_years_result__:
    'Utilidades o pérdidas de años anteriores que aún no se trasladaron a la cuenta 59 con el cierre anual.',
  __net_income__: 'Resultado del año en curso hasta la fecha de corte (igual al resultado neto del estado de resultados acumulado).',
}

/** Grupo de cada ratio para ordenarlos en secciones. */
export const RATIO_GROUPS: { id: string; label: string; help: string; keys: string[] }[] = [
  {
    id: 'liquidez',
    label: 'Liquidez',
    help: 'Capacidad de pagar las deudas de corto plazo con los activos corrientes.',
    keys: ['current_ratio', 'quick_ratio'],
  },
  {
    id: 'gestion',
    label: 'Gestión',
    help: 'Qué tan rápido se cobra, se paga y rota el inventario.',
    keys: [
      'receivables_turnover',
      'receivables_days',
      'payables_turnover',
      'payables_days',
      'inventory_turnover',
      'inventory_days',
    ],
  },
  {
    id: 'solvencia',
    label: 'Solvencia',
    help: 'Cuánto del negocio se financia con deuda frente a recursos propios.',
    keys: ['debt_ratio', 'debt_to_equity'],
  },
  {
    id: 'rentabilidad',
    label: 'Rentabilidad',
    help: 'Cuánto gana el negocio sobre sus ventas, sus activos y su patrimonio.',
    keys: ['gross_margin', 'operating_margin', 'net_margin', 'roa', 'roe'],
  },
]

/** Íconos y ayudas de los KPIs del inicio contable. */
/** `short`: etiqueta corta para tarjetas (la completa va en la ayuda «?»). */
export const KPI_META: Record<string, { icon: string; help: string; short?: string }> = {
  net_income: { icon: 'lucide:trending-up', short: 'Resultado', help: 'Ingresos − costos y gastos del mes (estado de resultados del periodo).' },
  net_income_ytd: { icon: 'lucide:calendar-range', short: 'Resultado del año', help: 'Resultado acumulado desde enero hasta el mes del periodo.' },
  cash_bank: { icon: 'lucide:landmark', short: 'Caja y bancos', help: 'Saldo de caja y bancos (cuenta 10) al último día del periodo.' },
  cxc: { icon: 'lucide:hand-coins', short: 'Por cobrar', help: 'Lo que deben los clientes y terceros (cuentas 12 y 13) al cierre del periodo.' },
  cxp: { icon: 'lucide:receipt', short: 'Por pagar', help: 'Lo que se debe a proveedores (cuentas 42 y 43) al cierre del periodo.' },
  inventories: { icon: 'lucide:package', short: 'Existencias', help: 'Valor de las existencias (cuentas 20 a 29) al cierre del periodo.' },
  liquidity: {
    icon: 'lucide:droplets',
    short: 'Liquidez',
    help: 'Activo corriente ÷ pasivo corriente. Mayor a 1 indica que se pueden cubrir las deudas de corto plazo.',
  },
  igv_balance: {
    icon: 'lucide:percent',
    short: 'IGV',
    help: 'IGV a pagar del periodo según la liquidación. En negativo, saldo a favor para el mes siguiente.',
  },
  total_assets: { icon: 'lucide:scale', short: 'Total activo', help: 'Total del activo del balance general al cierre del periodo.' },
  posted_entries: { icon: 'lucide:book-open', short: 'Asientos', help: 'Asientos registrados (no borradores) con fecha en el periodo.' },
}

export const TRIAL_BALANCE_HELP: ReportHelpItem[] = [
  { term: 'Saldo inicial', text: 'Saldo de la cuenta antes del inicio del periodo (deudor positivo, acreedor negativo).' },
  { term: 'Debe / Haber', text: 'Movimientos del periodo registrados en la cuenta.' },
  { term: 'Saldo', text: 'Saldo inicial + debe − haber al cierre del periodo.' },
  {
    term: 'Por centro de costo',
    text: 'Con un centro de costo elegido el reporte es analítico: solo incluye las líneas asignadas a ese centro, por eso el debe y el haber no tienen que coincidir.',
  },
]
