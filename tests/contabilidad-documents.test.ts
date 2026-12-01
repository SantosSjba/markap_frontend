import assert from 'node:assert/strict'
import {
  balanceKind,
  cancelReasonViolation,
  computeDocumentTotals,
  displayBalance,
  formatDocDate,
  identityDocumentViolation,
  isOverdue,
  isValidRuc,
  LINKED_TAX_CANCEL_TEXT,
  linkedTaxLabel,
  parseAmount,
  periodOfDate,
  previewFxSettlement,
  previewTransferFx,
  purchaseRecordingViolation,
  renta4taRetention,
  rucCheckDigit,
  salesCustomerViolation,
  salesSeriesKeyFor,
  splitIgvIpm,
  taxRateLabel,
} from '@modules/contabilidad/domain/document-rules'
import { pendingDetraccion, purchaseSettlementOption } from '@modules/contabilidad/features/compras/domain/purchase-rules'
import {
  toTransferRow,
  movementCancelMode,
  movementTotals,
  offsetAccountViolation,
  type TreasuryMovementLike,
} from '@modules/contabilidad/features/tesoreria/domain/treasury-rules'

const RATE_2026 = { igvPercent: 15.5, ipmPercent: 2.5 }

function movement(over: Partial<TreasuryMovementLike>): TreasuryMovementLike {
  return {
    id: 'm',
    movementType: 'IN',
    sourceType: 'BANK',
    cashBoxCode: null,
    cashBoxName: null,
    bankCode: 'BCP',
    bankName: 'BCP soles',
    transferGroupId: null,
    currencyCode: 'PEN',
    foreignAmount: null,
    exchangeRate: null,
    amount: '0',
    fxDifference: '0',
    movementDate: '2026-12-01',
    description: '',
    originType: 'MANUAL',
    status: 'ACTIVE',
    journalEntryId: null,
    cancelReason: null,
    ...over,
  }
}

export async function run() {
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
  }

  check('RUC: dígito verificador SUNAT (módulo 11) y prefijos', () => {
    assert.equal(rucCheckDigit('2060123456'), 5)
    assert.equal(isValidRuc('20601234565'), true)
    assert.equal(isValidRuc('20601234566'), false)
    assert.equal(isValidRuc('20100070970'), true)
    assert.equal(isValidRuc('30601234565'), false, 'prefijo 30 no existe')
    assert.equal(isValidRuc('2060123456'), false, '10 dígitos')
  })

  check('Documento de identidad (tabla 2): mensajes por tipo', () => {
    assert.equal(identityDocumentViolation('6', '20601234565'), null)
    assert.match(identityDocumentViolation('6', '20601234566')!, /dígito verificador/)
    assert.match(identityDocumentViolation('6', '2060123')!, /11 dígitos/)
    assert.equal(identityDocumentViolation('1', '45678912'), null)
    assert.match(identityDocumentViolation('1', '4567891')!, /8 dígitos/)
    assert.equal(identityDocumentViolation('4', 'X1234567'), null)
    assert.equal(identityDocumentViolation('7', 'AB123'), null)
    assert.match(identityDocumentViolation('1', '')!, /Ingrese/)
  })

  check('Cliente según comprobante: factura exige RUC; boleta varios < S/ 700', () => {
    assert.equal(salesCustomerViolation({ documentType: 'FACTURA', customerDocType: '6', totalPen: 5000 }), null)
    assert.match(salesCustomerViolation({ documentType: 'FACTURA', customerDocType: '1', totalPen: 50 })!, /RUC/)
    assert.match(salesCustomerViolation({ documentType: 'FACTURA', customerDocType: null, totalPen: 50 })!, /cliente/)
    assert.equal(salesCustomerViolation({ documentType: 'BOLETA', customerDocType: null, totalPen: 699.99 }), null)
    assert.match(salesCustomerViolation({ documentType: 'BOLETA', customerDocType: null, totalPen: 700 })!, /700/)
    assert.equal(salesCustomerViolation({ documentType: 'BOLETA', customerDocType: '1', totalPen: 9000 }), null)
  })

  check('Totales IGV + IPM (Ley 32387, 2026: 15.5% + 2.5%)', () => {
    const t = computeDocumentTotals({ base: 1000, taxable: true, rate: RATE_2026 })
    assert.deepEqual(
      { base: t.base, tax: t.tax, igv: t.igvPart, ipm: t.ipmPart, total: t.total, rate: t.ratePercent },
      { base: 1000, tax: 180, igv: 155, ipm: 25, total: 1180, rate: 18 },
    )
    assert.deepEqual(splitIgvIpm(18.01, RATE_2026), { igv: 15.51, ipm: 2.5 })
    const exempt = computeDocumentTotals({ base: 1000, taxable: false, rate: RATE_2026 })
    assert.equal(exempt.tax, 0)
    assert.equal(exempt.total, 1000)
    const usd = computeDocumentTotals({ base: 847.46, taxable: true, rate: RATE_2026, exchangeRate: 3.752 })
    assert.equal(usd.total, 1000)
    assert.equal(usd.totalPen, 3752)
    assert.equal(usd.basePen, 3179.67)
    assert.equal(usd.taxPen, 572.33)
    assert.equal(taxRateLabel(RATE_2026), 'IGV 15.5% + IPM 2.5% = 18%')
    assert.equal(taxRateLabel({ igvPercent: 18, ipmPercent: 0 }), 'IGV 18%')
  })

  check('Importes escritos por el usuario', () => {
    assert.equal(parseAmount('1,234.50'), 1234.5)
    assert.equal(parseAmount('1.234,50'), 1234.5)
    assert.equal(parseAmount('12,5'), 12.5)
    assert.ok(Number.isNaN(parseAmount('')))
    assert.ok(Number.isNaN(parseAmount('abc')))
  })

  check('Saldo: anulado «—», negativo = anticipo, vencido solo con saldo', () => {
    assert.equal(displayBalance('CANCELLED', '1180.00'), null)
    assert.equal(balanceKind('CANCELLED', '1180.00'), 'cancelled')
    assert.equal(balanceKind('PAID', '-50.00'), 'advance')
    assert.equal(balanceKind('PARTIAL', '10.00'), 'open')
    assert.equal(balanceKind('PAID', '0.00'), 'settled')
    assert.equal(isOverdue({ status: 'PENDING', dueDate: '2026-11-30', balanceAmount: '10' }, '2026-12-01'), true)
    assert.equal(isOverdue({ status: 'CANCELLED', dueDate: '2026-11-30', balanceAmount: '10' }, '2026-12-01'), false)
    assert.equal(isOverdue({ status: 'PAID', dueDate: '2026-11-30', balanceAmount: '0' }, '2026-12-01'), false)
  })

  check('Cobro/pago en moneda extranjera: diferencia de cambio 776/676', () => {
    // Factura USD 1,000 a TC 3.700 (S/ 3,700); se cobra en cuenta USD a TC 3.750 → ganancia 50
    const gain = previewFxSettlement({
      kind: 'COLLECTION',
      invoiceCurrency: 'USD',
      invoiceExchangeRate: 3.7,
      invoiceOpenBalancePen: 3700,
      paymentCurrency: 'USD',
      paymentAmount: 1000,
      dayExchangeRate: 3.75,
    })
    assert.deepEqual(
      { cash: gain.cashPen, applied: gain.appliedPen, fx: gain.fxDifference, rest: gain.remainingPen, error: gain.error },
      { cash: 3750, applied: 3700, fx: 50, rest: 0, error: null },
    )
    // Pago a proveedor de la misma factura con TC 3.750 → pérdida 50
    const loss = previewFxSettlement({
      kind: 'PAYMENT',
      invoiceCurrency: 'USD',
      invoiceExchangeRate: 3.7,
      invoiceOpenBalancePen: 3700,
      paymentCurrency: 'USD',
      paymentAmount: 1000,
      dayExchangeRate: 3.75,
    })
    assert.equal(loss.fxDifference, -50)
    // Factura PEN cobrada en soles: sin diferencia
    const pen = previewFxSettlement({
      kind: 'COLLECTION',
      invoiceCurrency: 'PEN',
      invoiceExchangeRate: null,
      invoiceOpenBalancePen: 1180,
      paymentCurrency: 'PEN',
      paymentAmount: 500,
      dayExchangeRate: null,
    })
    assert.deepEqual({ fx: pen.fxDifference, rest: pen.remainingPen }, { fx: 0, rest: 680 })
    assert.match(
      previewFxSettlement({ kind: 'COLLECTION', invoiceCurrency: 'PEN', invoiceExchangeRate: null, invoiceOpenBalancePen: 100, paymentCurrency: 'PEN', paymentAmount: 150, dayExchangeRate: null }).error!,
      /supera el saldo/,
    )
    assert.match(
      previewFxSettlement({ kind: 'PAYMENT', invoiceCurrency: 'USD', invoiceExchangeRate: 3.7, invoiceOpenBalancePen: 3700, paymentCurrency: 'PEN', paymentAmount: 100, dayExchangeRate: null }).error!,
      /tipo de cambio/,
    )
  })

  check('Transferencia entre monedas: ambos importes y diferencia', () => {
    assert.deepEqual(previewTransferFx({ fromCurrency: 'PEN', fromAmount: 3760, fromRate: null, toCurrency: 'USD', toAmount: 1000, toRate: 3.75 }), {
      fromPen: 3760,
      toPen: 3750,
      fxDifference: -10,
      error: null,
    })
    assert.equal(previewTransferFx({ fromCurrency: 'PEN', fromAmount: 100, fromRate: null, toCurrency: 'PEN', toAmount: 100, toRate: null }).fxDifference, 0)
    assert.match(previewTransferFx({ fromCurrency: 'USD', fromAmount: 10, fromRate: null, toCurrency: 'PEN', toAmount: 37, toRate: null }).error!, /USD/)
  })

  check('Compras: fecha de registro hasta 12 periodos; retención 4ta 8% > S/ 1,500', () => {
    assert.equal(purchaseRecordingViolation('2026-01-15', '2027-01-31'), null)
    assert.match(purchaseRecordingViolation('2026-01-15', '2027-02-01')!, /12 periodos/)
    assert.match(purchaseRecordingViolation('2026-03-15', '2026-03-14')!, /anterior/)
    assert.equal(renta4taRetention(2000, false), 160)
    assert.equal(renta4taRetention(1500, false), 0)
    assert.equal(renta4taRetention(2000, true), 0)
    assert.equal(pendingDetraccion({ detraccionAmount: '120.00', detraccionPaidAmount: '0.00' }), 120)
    assert.equal(pendingDetraccion({ detraccionAmount: '120.00', detraccionPaidAmount: '120.00' }), 0)
    assert.equal(
      purchaseSettlementOption({
        id: 'i',
        fullNumber: 'F001-1',
        supplierName: 'Prov',
        currencyCode: 'PEN',
        exchangeRate: null,
        balanceAmount: '1180.00',
        payableToSupplierAmount: '1038.40',
        detraccionAmount: '141.60',
        detraccionPaidAmount: '0',
      }).openBalancePen,
      '1038.4',
    )
  })

  check('Series automáticas, anulación, fechas y periodos', () => {
    assert.equal(salesSeriesKeyFor('FACTURA'), 'SALES_INVOICE')
    assert.equal(salesSeriesKeyFor('NOTA_CREDITO', 'BOLETA'), 'SALES_RECEIPT_CREDIT_NOTE')
    assert.equal(salesSeriesKeyFor('TICKET'), null)
    assert.match(cancelReasonViolation('abcd')!, /5 caracteres/)
    assert.equal(cancelReasonViolation('error de importe'), null)
    assert.equal(formatDocDate('2026-12-01'), '01/12/2026')
    assert.equal(formatDocDate(null), '—')
    assert.equal(
      linkedTaxLabel({ kind: 'RETENTION', date: '2026-11-15', amount: '35.4', reference: 'E001-12' }),
      'Retención · 15/11/2026 · E001-12 · S/ 35.40',
    )
    assert.equal(LINKED_TAX_CANCEL_TEXT.DETRACCION.title, 'Anular detracción')
    const periods = [
      { id: 'a', year: 2026, month: 11 },
      { id: 'b', year: 2026, month: 12 },
    ]
    assert.equal(periodOfDate(periods, '2026-12-31')?.id, 'b')
    assert.equal(periodOfDate(periods, '2027-01-01'), undefined)
  })

  check('Tesorería: contrapartidas, anulación por origen y transferencias', () => {
    assert.match(offsetAccountViolation('1212')!, /cobro/)
    assert.match(offsetAccountViolation('4212')!, /pago/)
    assert.match(offsetAccountViolation('1041')!, /transferencia/)
    assert.equal(offsetAccountViolation('6591'), null)
    assert.equal(movementCancelMode(movement({})), 'MOVEMENT')
    assert.equal(movementCancelMode(movement({ originType: 'SALES_COLLECTION' })), 'DOCUMENT')
    assert.equal(movementCancelMode(movement({ originType: 'TRANSFER', movementType: 'TRANSFER_OUT', transferGroupId: 'g' })), 'TRANSFER')
    assert.equal(movementCancelMode(movement({ status: 'CANCELLED' })), 'NONE')
    const row = toTransferRow({
      transferGroupId: 'g',
      movementDate: '2026-11-10',
      description: 'Compra de dólares',
      status: 'ACTIVE',
      from: { label: 'BCP soles', currencyCode: 'PEN', amount: '3760.00', amountPen: '3760.00' },
      to: { label: 'BCP dólares', currencyCode: 'USD', amount: '1000.00', amountPen: '3750.00' },
      fxDifference: '-10.00',
      cancelReason: null,
      journalEntryId: 'j',
    })
    assert.deepEqual(
      { from: row.fromAmount, to: row.toAmount, toPen: row.toPen, toCur: row.toCurrency, fx: row.fxDifference, label: row.toLabel },
      { from: 3760, to: 1000, toPen: 3750, toCur: 'USD', fx: -10, label: 'BCP dólares' },
    )
    assert.deepEqual(
      movementTotals([
        movement({ amount: '100.00' }),
        movement({ movementType: 'OUT', amount: '30.00' }),
        movement({ movementType: 'OUT', amount: '50.00', status: 'CANCELLED' }),
      ]),
      { inflow: 100, outflow: 30, net: 70, transfersIn: 0, transfersOut: 0 },
    )
  })
}
