import type { OptionCard } from '@shared/presentation/components/forms/OptionCardGroup.vue'
import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'
import type { IgvLineKey } from '../domain/taxes.rules'
import type { WithholdingDirection, WithholdingKind } from '../domain/taxes.types'

/** Etiquetas y ayudas de Tributos (sin códigos crudos en pantalla). */

export const DIRECTION_LABELS: Record<WithholdingDirection, string> = {
  PRACTICED: 'Practicada',
  SUFFERED: 'Sufrida',
}

export const DETRACTION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente de depósito',
  PAID: 'Depositada',
  CANCELLED: 'Anulada',
}

export const WITHHOLDING_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Vigente',
  REGISTERED: 'Registrada',
  POSTED: 'Registrada',
  CANCELLED: 'Anulada',
}

export function withholdingStatusLabel(kind: WithholdingKind, status: string, fromApi?: Record<string, string>) {
  if (kind === 'DETRACCION') return DETRACTION_STATUS_LABELS[status] ?? fromApi?.[status] ?? 'Registrada'
  return WITHHOLDING_STATUS_LABELS[status] ?? fromApi?.[status] ?? 'Registrada'
}

export function withholdingStatusVariant(status: string): 'success' | 'warning' | 'neutral' | 'error' | 'info' {
  if (status === 'PAID') return 'success'
  if (status === 'PENDING') return 'warning'
  if (status === 'CANCELLED') return 'error'
  return 'info'
}

export const RETENTION_TYPE_LABELS: Record<string, string> = {
  IGV: 'Retención IGV (3%)',
  RENTA: 'Renta de cuarta categoría (8%)',
}

export const PERCEPTION_TYPE_LABELS: Record<string, string> = {
  IGV: 'Percepción IGV',
}

export interface WithholdingKindMeta {
  title: string
  singular: string
  icon: string
  subtitle: string
  newLabel: string
  helpItems: HelpTooltipItem[]
  directionOptions: OptionCard[]
  directionHelp: string
}

export const WITHHOLDING_KIND_META: Record<WithholdingKind, WithholdingKindMeta> = {
  DETRACCION: {
    title: 'Detracciones',
    singular: 'detracción',
    icon: 'lucide:landmark',
    subtitle: 'Sistema de pago de obligaciones tributarias (SPOT) vinculado a cada comprobante',
    newLabel: 'Registrar detracción',
    helpItems: [
      {
        term: 'Qué es',
        text: 'Un porcentaje del total de la operación que el cliente deposita en la cuenta de detracciones del proveedor en el Banco de la Nación. Solo sirve para pagar tributos.',
      },
      {
        term: 'Cuándo aplica',
        text: 'Operaciones sujetas mayores a S/ 700 (importe total con IGV), según el anexo y la tasa vigente del bien o servicio (RS 183-2004/SUNAT).',
      },
      {
        term: 'Practicada',
        text: 'La empresa es la clienta: deposita la detracción al proveedor y paga el saldo restante de la factura de compra.',
      },
      {
        term: 'Sufrida',
        text: 'La empresa es la proveedora: su cliente depositó la detracción en la cuenta del Banco de la Nación de la empresa; rebaja el saldo por cobrar de la factura de venta.',
      },
    ],
    directionOptions: [
      {
        value: 'PRACTICED',
        label: 'Practicada (compra)',
        description: 'La empresa deposita la detracción en la cuenta BN del proveedor.',
        icon: 'lucide:arrow-up-right',
      },
      {
        value: 'SUFFERED',
        label: 'Sufrida (venta)',
        description: 'El cliente depositó la detracción en la cuenta BN de la empresa.',
        icon: 'lucide:arrow-down-left',
      },
    ],
    directionHelp:
      'Practicada: usted compra y deposita. Sufrida: usted vende y su cliente depositó en su cuenta de detracciones.',
  },
  RETENCION: {
    title: 'Retenciones',
    singular: 'retención',
    icon: 'lucide:hand-coins',
    subtitle: 'Retenciones de IGV y de renta de cuarta categoría vinculadas a cada comprobante',
    newLabel: 'Registrar retención',
    helpItems: [
      {
        term: 'Retención IGV',
        text: '3% del importe total con IGV en operaciones mayores a S/ 700. Solo la practica quien fue designado agente de retención por SUNAT.',
      },
      {
        term: 'Renta de cuarta categoría',
        text: '8% de los recibos por honorarios que superan el monto mínimo; se declara en el PDT 621 / PLAME.',
      },
      {
        term: 'Practicada',
        text: 'La empresa es agente y retuvo a su proveedor: no reduce su IGV; se declara y paga aparte en el PDT 626.',
      },
      {
        term: 'Sufrida',
        text: 'Un cliente agente retuvo a la empresa: se descuenta del IGV por pagar y el saldo no aplicado se arrastra al mes siguiente.',
      },
    ],
    directionOptions: [
      {
        value: 'PRACTICED',
        label: 'Practicada (compra)',
        description: 'La empresa retuvo a su proveedor (agente de retención).',
        icon: 'lucide:arrow-up-right',
      },
      {
        value: 'SUFFERED',
        label: 'Sufrida (venta)',
        description: 'Un cliente agente retuvo a la empresa: se aplica contra el IGV.',
        icon: 'lucide:arrow-down-left',
      },
    ],
    directionHelp:
      'Practicada: la empresa retuvo (se declara en el PDT 626). Sufrida: le retuvieron (reduce el IGV por pagar).',
  },
  PERCEPCION: {
    title: 'Percepciones',
    singular: 'percepción',
    icon: 'lucide:badge-percent',
    subtitle: 'Percepciones de IGV en ventas y compras vinculadas a cada comprobante',
    newLabel: 'Registrar percepción',
    helpItems: [
      {
        term: 'Qué es',
        text: 'Un cobro adicional al precio que el vendedor designado agente de percepción hace a su cliente como adelanto del IGV de este.',
      },
      {
        term: 'Tasas',
        text: '2% en venta interna en general, 0.5% si el comprador también es agente de percepción y 1% en combustibles.',
      },
      {
        term: 'Practicada',
        text: 'La empresa es agente y percibió a su cliente: se declara y paga aparte en el PDT 697.',
      },
      {
        term: 'Sufrida',
        text: 'El proveedor percibió a la empresa: se descuenta del IGV por pagar y el saldo no aplicado se arrastra.',
      },
    ],
    directionOptions: [
      {
        value: 'PRACTICED',
        label: 'Practicada (venta)',
        description: 'La empresa percibió a su cliente (agente de percepción).',
        icon: 'lucide:arrow-up-right',
      },
      {
        value: 'SUFFERED',
        label: 'Sufrida (compra)',
        description: 'El proveedor percibió a la empresa: se aplica contra el IGV.',
        icon: 'lucide:arrow-down-left',
      },
    ],
    directionHelp:
      'Practicada: la empresa percibió (PDT 697). Sufrida: el proveedor le percibió (reduce el IGV por pagar).',
  },
}

export const IGV_LINE_META: Record<IgvLineKey, { label: string; help: string }> = {
  salesDebit: {
    label: 'Débito fiscal de ventas',
    help: 'IGV + IPM de las ventas gravadas del periodo (en el comprobante se informa como tributo 1000 a la tasa total).',
  },
  salesCreditNotes: {
    label: 'Notas de crédito de ventas',
    help: 'IGV de las notas de crédito emitidas: disminuye el débito fiscal.',
  },
  netDebit: {
    label: 'Débito fiscal neto',
    help: 'Débito de ventas menos notas de crédito de ventas (más notas de débito).',
  },
  purchaseCredit: {
    label: 'Crédito fiscal de compras',
    help: 'IGV de compras con derecho a crédito (facturas). Boletas, recibos por honorarios y tickets no dan crédito fiscal.',
  },
  purchaseCreditNotes: {
    label: 'Notas de crédito de compras',
    help: 'IGV de las notas de crédito recibidas de proveedores: disminuye el crédito fiscal.',
  },
  netCredit: {
    label: 'Crédito fiscal neto',
    help: 'Crédito de compras menos notas de crédito recibidas.',
  },
  previousCredit: {
    label: 'Saldo a favor del periodo anterior',
    help: 'Crédito fiscal no usado el mes anterior. Se resta antes de aplicar percepciones y retenciones.',
  },
  taxResult: {
    label: 'Impuesto resultante',
    help: 'Débito neto − crédito neto − saldo a favor anterior. Si es negativo, es saldo a favor para el próximo mes.',
  },
  ownTaxPayable: {
    label: 'IGV propio por pagar',
    help: 'Impuesto resultante cuando es positivo: el IGV de la empresa antes de aplicar percepciones y retenciones sufridas.',
  },
  perceptionsApplied: {
    label: 'Percepciones sufridas aplicadas',
    help: 'Percepciones que le hicieron sus proveedores (saldo anterior + del periodo), aplicadas hasta el IGV propio. Lo no aplicado se arrastra.',
  },
  retentionsApplied: {
    label: 'Retenciones sufridas aplicadas',
    help: 'Retenciones que le hicieron sus clientes agentes, aplicadas después de las percepciones. Lo no aplicado se arrastra.',
  },
  balanceToPay: {
    label: 'IGV a pagar',
    help: 'Importe a pagar en el PDT 621 por IGV + IPM luego de aplicar saldo a favor, percepciones y retenciones sufridas.',
  },
  balanceInFavor: {
    label: 'Saldo a favor para el siguiente periodo',
    help: 'Crédito fiscal que no se usó este mes; pasa como «saldo a favor del periodo anterior» del mes siguiente.',
  },
}

export const IPM_HELP =
  'Desde 2026 la tasa total de 18% se reparte entre IGV (cuenta 40111) e Impuesto de Promoción Municipal (IPM, 40112) según la Ley 32387: 2026 = 15.5% + 2.5%; 2027 = 15% + 3%; 2028 = 14.5% + 3.5%; 2029 en adelante = 14% + 4%.'

export const PRACTICED_HELP =
  'Lo que la empresa retuvo o percibió como agente designado. No reduce su IGV: se declara y paga por separado (PDT 626 retenciones, PDT 697 percepciones).'

export const REGIME_HELP: Record<string, string> = {
  GENERAL:
    'Régimen General: 29.5% sobre la renta neta anual. Pago a cuenta mensual: el mayor entre el coeficiente (impuesto del año anterior ÷ ingresos) y 1.5% de los ingresos netos.',
  RMT: 'Régimen MYPE Tributario: 10% sobre las primeras 15 UIT de renta neta y 29.5% sobre el exceso. Pago a cuenta: 1% de los ingresos netos si los ingresos del año no superan 300 UIT; si los superan, el mayor entre coeficiente y 1.5%. Límite del régimen: 1,700 UIT.',
  RER: 'Régimen Especial: cuota mensual definitiva de 1.5% de los ingresos netos; no presenta declaración anual. Límite de ingresos y compras: S/ 525,000 al año.',
}

export const ADVANCE_METHOD_LABELS: Record<string, string> = {
  RMT_REDUCED: 'RMT 1%',
  COEFFICIENT: 'Coeficiente',
  MINIMUM_PERCENT: 'Mínimo 1.5%',
  RER_FINAL: 'Cuota RER',
}

export const ADVANCE_SOURCE_LABELS: Record<string, string> = {
  REGISTERED: 'Pagado registrado',
  COMPUTED: 'Calculado',
}

export const ADVANCES_RULE_HELP =
  'Regla única, mes a mes: si registró el importe pagado del mes (pestaña Ajustes), se usa ese importe; si no, el pago a cuenta calculado. La suma de enero al mes actual se resta del impuesto estimado.'

export const REGIME_LABELS: Record<string, string> = {
  GENERAL: 'Régimen General',
  RMT: 'Régimen MYPE Tributario',
  RER: 'Régimen Especial',
}

export const BN_DEPOSIT_HELP =
  'La detracción se deposita en la cuenta de detracciones del proveedor en el Banco de la Nación (no en su cuenta comercial), con la constancia de depósito, antes del pago o hasta el 5.º día hábil del mes siguiente.'
