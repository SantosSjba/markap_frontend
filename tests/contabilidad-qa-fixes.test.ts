import assert from 'node:assert/strict'
import {
  hasLedgerDifference,
  movementTotals,
  treasuryLedgerSummary,
  type TreasuryMovementLike,
} from '@modules/contabilidad/features/tesoreria/domain/treasury-rules'
import { closingScopeNotice, summarizePeriodLabels } from '@modules/contabilidad/features/cierre/domain/closing-rules'
import {
  defaultPurchaseAccount,
  purchaseAccountClassLabel,
  purchaseSeriesPlaceholder,
} from '@modules/contabilidad/features/compras/domain/purchase-rules'
import {
  collectionsOfDocumentType,
  compareCustomers,
  salesDocumentTypeFromNumber,
} from '@modules/contabilidad/features/ventas-contables/domain/sales-rules'
import { cashFlowTreasuryTotals } from '@modules/contabilidad/features/reportes-financieros/domain/cash-flow-treasury'
import { countLabel } from '@modules/contabilidad/domain/plural'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  const mv = (over: Partial<TreasuryMovementLike>): TreasuryMovementLike => ({
    id: 'm',
    movementType: 'IN',
    sourceType: 'CASH',
    cashBoxCode: null,
    cashBoxName: null,
    bankCode: null,
    bankName: null,
    transferGroupId: null,
    currencyCode: 'PEN',
    foreignAmount: null,
    exchangeRate: null,
    amount: '0',
    movementDate: '2026-12-01',
    description: '',
    journalEntryId: null,
    ...over,
  })

  check('Tesorería: saldo contable vs. tesorería (caso QA caja 4,513 vs 4,413)', () => {
    const s = treasuryLedgerSummary([
      { accountId: 'a1011', isActive: true, balancePen: 4000, ledgerBalance: '4513.00' },
      { accountId: 'a1011', isActive: true, balancePen: 413, ledgerBalance: '4513.00' },
      { accountId: 'a1012', isActive: false, balancePen: 50, ledgerBalance: '50.00' },
    ])
    assert.deepEqual(s, { treasury: 4413, ledger: 4513, difference: 100, hasLedger: true })
    assert.equal(hasLedgerDifference(s.difference), true)
    assert.equal(hasLedgerDifference('0.00'), false)
    assert.equal(hasLedgerDifference(0.004), false)
  })
  check('Tesorería: bancos 894 vs 835 y sin saldo contable del backend', () => {
    const s = treasuryLedgerSummary([
      { accountId: 'pen', isActive: true, balancePen: 535, ledgerBalance: '594.00' },
      { accountId: 'usd', isActive: true, balancePen: 300, ledgerBalance: '300.00' },
    ])
    assert.deepEqual(s, { treasury: 835, ledger: 894, difference: 59, hasLedger: true })
    assert.equal(treasuryLedgerSummary([{ accountId: 'x', isActive: true, balancePen: 10 }]).hasLedger, false)
    assert.equal(treasuryLedgerSummary([]).hasLedger, false)
  })
  check('Tesorería: las transferencias internas no son ingresos ni egresos', () => {
    const rows = [
      mv({ amount: '100.00' }),
      mv({ movementType: 'OUT', amount: '30.00' }),
      mv({ movementType: 'TRANSFER_OUT', amount: '500.00', transferGroupId: 'g', originType: 'TRANSFER' }),
      mv({ movementType: 'TRANSFER_IN', amount: '500.00', transferGroupId: 'g', originType: 'TRANSFER' }),
      mv({ movementType: 'OUT', amount: '9.00', status: 'CANCELLED' }),
    ]
    assert.deepEqual(movementTotals(rows, { excludeTransfers: true }), {
      inflow: 100,
      outflow: 30,
      net: 70,
      transfersIn: 500,
      transfersOut: 500,
    })
    assert.deepEqual(movementTotals(rows), { inflow: 600, outflow: 530, net: 70, transfersIn: 0, transfersOut: 0 })
  })
  check('Flujo de caja: totales sin transferencias internas', () => {
    assert.deepEqual(
      cashFlowTreasuryTotals([
        { movementType: 'IN', inAmount: '1200.50', outAmount: '0.00' },
        { movementType: 'OUT', inAmount: '0.00', outAmount: '300.25' },
        { movementType: 'TRANSFER_IN', inAmount: '800.00', outAmount: '0.00' },
        { movementType: 'TRANSFER_OUT', inAmount: '0.00', outAmount: '800.00' },
      ]),
      { totalIn: 1200.5, totalOut: 300.25, net: 900.25, transfersIn: 800, transfersOut: 800 },
    )
  })
  check('Cierre: el aviso lista solo lo que se cerrará y menciona el bloqueo', () => {
    const months = ['Enero 2025', 'Febrero 2025', 'Marzo 2025', 'Septiembre 2026', 'Noviembre 2026']
    assert.equal(summarizePeriodLabels(months.slice(0, 2)), 'Enero 2025, Febrero 2025')
    assert.equal(summarizePeriodLabels(months), 'Enero 2025, …, Septiembre 2026, Noviembre 2026 (5 meses)')
    const blocked = closingScopeNotice({
      autoClosePeriods: [],
      blockingPeriods: [{ label: 'Octubre 2026' }],
      pendingAutoClosePeriods: [{ label: 'Septiembre 2026' }, { label: 'Noviembre 2026' }],
    })
    assert.equal(blocked?.type, 'warning')
    assert.equal(
      blocked?.text,
      'Primero cierre Octubre 2026: tiene asientos y sigue abierto. Después, al cerrar este mes también se cerrarán los meses vacíos: Septiembre 2026, Noviembre 2026.',
    )
    assert.deepEqual(closingScopeNotice({ autoClosePeriods: [{ label: 'Noviembre 2026' }] }), {
      type: 'info',
      text: 'También se cerrará (sin asientos): Noviembre 2026.',
    })
    assert.equal(closingScopeNotice({ autoClosePeriods: [] }), null)
  })
  check('Compras: cuenta por defecto 60x/63x (nunca 3361) y serie de ejemplo por tipo', () => {
    const asset = { value: 'a', code: '3361' }
    const goods = { value: 'b', code: '6011' }
    const services = { value: 'c', code: '6311' }
    const opts = [asset, goods, services]
    assert.equal(defaultPurchaseAccount(opts)?.code, '6011')
    assert.equal(defaultPurchaseAccount([asset, services])?.code, '6311')
    assert.equal(defaultPurchaseAccount([{ value: 'x', code: '6591' }, asset])?.code, '6591')
    assert.equal(defaultPurchaseAccount([asset])?.code, '3361')
    assert.equal(purchaseAccountClassLabel('3361'), 'Activo (inmovilizado / intangible)')
    assert.equal(purchaseAccountClassLabel('6011'), 'Compras')
    assert.equal(purchaseAccountClassLabel('6311'), 'Gasto')
    assert.equal(purchaseSeriesPlaceholder('BOLETA'), 'B001 o EB01')
    assert.equal(purchaseSeriesPlaceholder('FACTURA'), 'F001 o E001')
    assert.equal(purchaseSeriesPlaceholder('RECIBO_HONORARIOS'), 'E001')
  })
  check('Ventas: cobros por tipo de comprobante y orden de clientes', () => {
    assert.equal(salesDocumentTypeFromNumber('B001-00000012'), 'BOLETA')
    assert.equal(salesDocumentTypeFromNumber('EB01-1'), 'BOLETA')
    assert.equal(salesDocumentTypeFromNumber('F001-3'), 'FACTURA')
    assert.equal(salesDocumentTypeFromNumber('E001-3'), 'FACTURA')
    assert.equal(salesDocumentTypeFromNumber('0001-3'), null)
    const cols = [
      { invoiceId: 'f1', invoiceFullNumber: 'F001-1', amount: '500' },
      { invoiceId: 'b1', invoiceFullNumber: 'B001-1', amount: '120' },
      { invoiceId: 'x1', invoiceFullNumber: '0001-9', amount: '10' },
    ]
    assert.deepEqual(collectionsOfDocumentType(cols, 'BOLETA', new Set()).map((c) => c.invoiceId), ['b1'])
    assert.deepEqual(collectionsOfDocumentType(cols, 'BOLETA', new Set(['x1'])).map((c) => c.invoiceId), ['b1', 'x1'])
    assert.deepEqual(collectionsOfDocumentType(cols, 'FACTURA', new Set()).map((c) => c.invoiceId), ['f1'])
    const customers = [
      { businessName: 'Zeta SAC', documentNumber: '20111' },
      { businessName: 'álvarez', documentNumber: '4455' },
      { businessName: 'Alvarez', documentNumber: '1122' },
    ]
    assert.deepEqual(
      [...customers].sort(compareCustomers).map((c) => c.documentNumber),
      ['1122', '4455', '20111'],
    )
  })
  check('Plurales', () => {
    assert.equal(countLabel(1, 'pago', 'pagos'), '1 pago')
    assert.equal(countLabel(0, 'pago', 'pagos'), '0 pagos')
  })
  console.log(`contabilidad-qa-fixes: ${passed} passed`)
}
