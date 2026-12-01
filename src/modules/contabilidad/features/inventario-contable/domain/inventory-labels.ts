/** Ayudas («?») del inventario permanente valorizado. */

export interface InventoryHelpItem {
  term: string
  text: string
}

export const COST_METHOD_HELP: InventoryHelpItem[] = [
  {
    term: 'Promedio ponderado',
    text: 'Cada salida se valora al costo promedio del saldo: (valor del saldo + valor de la entrada) ÷ (cantidad del saldo + cantidad de la entrada).',
  },
  {
    term: 'PEPS',
    text: 'Primeras entradas, primeras salidas: cada salida toma el costo de los lotes más antiguos que quedan en stock.',
  },
  {
    term: 'Bloqueo',
    text: 'Una vez que el ítem tiene movimientos el método ya no se puede cambiar (el kárdex y la contabilidad quedarían descuadrados). SUNAT exige mantener el método en el ejercicio.',
  },
]

export const OFFSET_HELP: InventoryHelpItem[] = [
  {
    term: 'Variación de existencias (61)',
    text: 'Use esta opción si la factura de compra ya se registró en Compras (cuenta 60): la entrada al almacén va Dr 20 / Cr 61.',
  },
  {
    term: 'Cuentas por pagar (421)',
    text: 'Solo si la compra no tiene comprobante registrado en Compras: la entrada genera la deuda con el proveedor (Dr 20 / Cr 421).',
  },
]

export const REASON_HELP =
  'El motivo define el asiento y el tipo de operación de SUNAT (tabla 12) que va al formato 13.1: venta (01), compra (02), salida a producción (10), mermas (13), saldo inicial (16), entrada de producción (19), devoluciones (24 y 25) y ajuste por diferencia de inventario (28).'

export const ANNUL_HELP =
  'Solo se puede anular el último movimiento vigente de cada ítem: anular uno anterior cambiaría el costo de los siguientes. Para corregir uno antiguo, anule primero los posteriores. La anulación revierte el asiento contable con fecha del movimiento; el periodo debe estar abierto.'

export const MOVEMENT_TYPE_HELP: InventoryHelpItem[] = [
  { term: 'Entrada', text: 'Aumenta el stock: compras, devoluciones de clientes, producción o saldo inicial.' },
  { term: 'Salida', text: 'Disminuye el stock al costo del método (promedio o PEPS): ventas, consumo, mermas o devoluciones a proveedores.' },
  { term: 'Ajuste', text: 'Corrige el stock tras un conteo físico: cantidad positiva (sobrante) o negativa (faltante).' },
]

export const VALUED_HELP: InventoryHelpItem[] = [
  { term: 'Valorizado', text: 'Stock de cada ítem al último día del periodo multiplicado por su costo según el kárdex.' },
  {
    term: 'Cuadre con contabilidad',
    text: 'Compara el valor del kárdex con el saldo de cada cuenta de existencias (20 a 28) a la misma fecha. Una diferencia indica asientos manuales en la cuenta o movimientos sin asiento.',
  },
]

export const FORMAT_131_HELP =
  'Registro de inventario permanente valorizado (formato 13.1 del PLE): una fila por movimiento con tipo de comprobante (tabla 10), tipo de operación (tabla 12), entradas, salidas y saldo valorizado. Obligatorio para empresas con ingresos mayores a 1,500 UIT.'

export const KARDEX_HELP: InventoryHelpItem[] = [
  { term: 'Saldo inicial', text: 'Cantidad y valor del ítem antes de la fecha inicial del filtro.' },
  { term: 'Entradas / Salidas', text: 'Cantidad, costo unitario y total de cada movimiento vigente (los anulados no se muestran).' },
  { term: 'Saldo', text: 'Cantidad, costo unitario y valor del ítem después de cada movimiento.' },
]
