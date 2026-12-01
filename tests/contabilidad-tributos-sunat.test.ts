import assert from 'node:assert/strict'
import {
  buildIgvCarryForward,
  buildIgvLiquidationLines,
  carryForwardIsConsistent,
  computeWithholdingAmount,
  detraccionToRow,
  exceedsWithholdingThreshold,
  formatPeriodName,
  invoiceSourceFor,
  summarizeWithholdings,
  toAmount,
  validateCancelReason,
} from '@modules/contabilidad/features/tributos/domain/taxes.rules'
import { matchesSearch, paginateRows } from '@modules/contabilidad/features/tributos/domain/pagination'
import type { ContabilidadIgvSummaryDTO } from '@modules/contabilidad/features/tributos/domain/taxes.types'
import {
  balanceNature,
  countLabel,
  flattenSireDifferences,
  ledgerAccountSummary,
  isReplacedBySire,
  pleFileName,
  pleFormatLabel,
  sireDifferenceCount,
  sireFileName,
  summarizeRegister,
  summarizeTreasury,
} from '@modules/contabilidad/features/libros-e/domain/ple.rules'
import {
  addDaysIso,
  cpeDeadlineState,
  cpeSendDeadline,
  daysLeftToVoid,
  isCpeNoteEmittable,
  requiresSingleReference,
  validateProviderEnvironment,
} from '@modules/contabilidad/features/facturacion-electronica/domain/cpe.rules'
import {
  cpeLogDeadline,
  cpeLogResponse,
  cpeLogStatusGroup,
  summarizeCpeLogs,
} from '@modules/contabilidad/features/cpe-log/domain/cpe-log.rules'
import type { ContabilidadCpeLogDTO } from '@modules/contabilidad/features/cpe-log/domain/cpe-log.types'
import { PLE_BRACKET_LABELS } from '@modules/contabilidad/features/libros-e/domain/ple.types'
import { formatAuditSummary, formatAuditValue } from '@modules/contabilidad/features/auditoria/domain/audit.types'
import {
  httpStatusOf,
  isSecretsKeyMissing,
  solStatusLabel,
} from '@modules/contabilidad/features/declaraciones-sol/domain/sol.rules'

function igvSummary(overrides: Partial<ContabilidadIgvSummaryDTO> = {}): ContabilidadIgvSummaryDTO {
  return {
    periodId: 'p',
    year: 2026,
    month: 10,
    igvPercent: 18,
    igvOnlyPercent: 15.5,
    ipmPercent: 2.5,
    salesTaxableBase: '55555.56',
    purchaseTaxableBase: '44444.44',
    purchaseCreditIgv: '8000.00',
    purchaseCreditNoteIgv: '0.00',
    salesDebitIgv: '10000.00',
    salesCreditNoteIgv: '0.00',
    retentionsIgv: '300.00',
    perceptionsIgv: '200.00',
    netDebitIgv: '10000.00',
    netCreditIgv: '8000.00',
    previousCreditBalance: '500.00',
    taxResult: '1500.00',
    ownTaxPayable: '1500.00',
    previousPerceptionsBalance: '100.00',
    perceptionsApplied: '300.00',
    perceptionsCarryForward: '0.00',
    previousRetentionsBalance: '0.00',
    retentionsApplied: '300.00',
    retentionsCarryForward: '0.00',
    balanceToPay: '900.00',
    balanceInFavor: '0.00',
    practiced: { retentionsPdt626: '1000.00', perceptionsPdt697: '0.00' },
    split: {
      debit: { igv: '8611.11', ipm: '1388.89' },
      credit: { igv: '6888.89', ipm: '1111.11' },
      payable: { igv: '775.00', ipm: '125.00' },
    },
    ...overrides,
  }
}

function log(overrides: Partial<ContabilidadCpeLogDTO>): ContabilidadCpeLogDTO {
  return {
    id: 'l',
    periodId: null,
    legalEntityId: null,
    sourceType: null,
    sourceId: null,
    documentKind: 'FACTURA',
    documentRef: 'F001-1',
    sunatStatus: 'SENT',
    statusLabel: 'Enviado',
    issueDate: null,
    sendDeadline: null,
    isSimulated: false,
    ticket: null,
    sunatResponseCode: null,
    sunatResponseMessage: null,
    sentAt: null,
    acceptedAt: null,
    xmlHash: null,
    cdrReference: null,
    notes: null,
    createdAt: '2026-11-20T15:00:00.000Z',
    updatedAt: '2026-11-20T15:00:00.000Z',
    ...overrides,
  }
}

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Tributos: periodo como «Enero 2026» y montos de la API', () => {
    assert.equal(formatPeriodName(2026, 1), 'Enero 2026')
    assert.equal(formatPeriodName(2026, 10), 'Octubre 2026')
    assert.equal(toAmount('1,234.50'), 1234.5)
    assert.equal(toAmount(''), 0)
    assert.equal(toAmount(null), 0)
  })

  check('Tributos: importe = base × tasa redondeado y umbral S/ 700', () => {
    assert.equal(computeWithholdingAmount('1180.00', '12'), 141.6)
    assert.equal(computeWithholdingAmount(1000, 3), 30)
    assert.equal(computeWithholdingAmount('333.33', '10'), 33.33)
    assert.equal(exceedsWithholdingThreshold('700.00'), false)
    assert.equal(exceedsWithholdingThreshold('700.01'), true)
  })

  check('Tributos: comprobante vinculado según tipo y dirección', () => {
    assert.equal(invoiceSourceFor('DETRACCION', 'PRACTICED'), 'PURCHASE')
    assert.equal(invoiceSourceFor('DETRACCION', 'SUFFERED'), 'SALES')
    assert.equal(invoiceSourceFor('RETENCION', 'PRACTICED'), 'PURCHASE')
    assert.equal(invoiceSourceFor('RETENCION', 'SUFFERED'), 'SALES')
    assert.equal(invoiceSourceFor('PERCEPCION', 'PRACTICED'), 'SALES')
    assert.equal(invoiceSourceFor('PERCEPCION', 'SUFFERED'), 'PURCHASE')
  })

  check('Tributos: motivo de anulación de al menos 5 caracteres', () => {
    assert.notEqual(validateCancelReason(''), '')
    assert.notEqual(validateCancelReason(' abc '), '')
    assert.equal(validateCancelReason('Error de RUC'), '')
  })

  check('Tributos: KPIs separan practicadas/sufridas y excluyen anuladas', () => {
    const base = {
      periodId: 'p',
      purchaseInvoiceId: null,
      invoiceFullNumber: 'F001-1',
      rateId: null,
      rateDescription: null,
      supplierRuc: '20100000001',
      supplierName: 'Proveedor',
      certificateNumber: '123',
      operationDate: '2026-10-05',
      baseAmount: '1180.00',
      ratePercent: '12',
      paidAt: null,
      treasuryMovementId: null,
      journalEntryId: null,
      createdAt: '2026-10-05',
    }
    const rows = [
      detraccionToRow({ ...base, id: '1', direction: 'PRACTICED', amount: '141.60', status: 'PENDING' }),
      detraccionToRow({ ...base, id: '2', direction: 'PRACTICED', amount: '100.00', status: 'PAID' }),
      detraccionToRow({ ...base, id: '3', direction: 'SUFFERED', amount: '50.00', status: 'PAID' }),
      detraccionToRow({ ...base, id: '4', direction: 'PRACTICED', amount: '999.00', status: 'CANCELLED' }),
    ]
    const t = summarizeWithholdings(rows)
    assert.equal(t.count, 3)
    assert.equal(t.practicedTotal, 241.6)
    assert.equal(t.sufferedTotal, 50)
    assert.equal(t.pendingTotal, 141.6)
    assert.equal(t.pendingCount, 1)
    // Sin dirección (datos antiguos) se trata como practicada
    assert.equal(detraccionToRow({ ...base, id: '5', amount: '1', status: 'PAID' }).direction, 'PRACTICED')
  })

  check('Tributos: liquidación IGV en orden y arrastre consistente', () => {
    const s = igvSummary()
    const lines = buildIgvLiquidationLines(s)
    assert.deepEqual(
      lines.map((l) => l.key),
      [
        'salesDebit',
        'salesCreditNotes',
        'netDebit',
        'purchaseCredit',
        'purchaseCreditNotes',
        'netCredit',
        'previousCredit',
        'taxResult',
        'ownTaxPayable',
        'perceptionsApplied',
        'retentionsApplied',
        'balanceToPay',
        'balanceInFavor',
      ],
    )
    const byKey = Object.fromEntries(lines.map((l) => [l.key, l.amount]))
    assert.equal(byKey.netDebit! - byKey.netCredit! - byKey.previousCredit!, byKey.taxResult)
    assert.equal(byKey.ownTaxPayable! - byKey.perceptionsApplied! - byKey.retentionsApplied!, byKey.balanceToPay)
    const carry = buildIgvCarryForward(s)
    assert.equal(carry.length, 2)
    assert.ok(carry.every(carryForwardIsConsistent))
    assert.equal(carryForwardIsConsistent({ key: 'retentions', previous: 0, period: 300, applied: 100, carryForward: 0 }), false)
  })

  check('Paginación y búsqueda en cliente', () => {
    const rows = Array.from({ length: 25 }, (_, i) => i + 1)
    assert.deepEqual(paginateRows(rows, 1, 10), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    assert.deepEqual(paginateRows(rows, 3, 10), [21, 22, 23, 24, 25])
    assert.deepEqual(paginateRows(rows, 9, 10), [21, 22, 23, 24, 25])
    assert.equal(matchesSearch('construccion', 'Construcción SAC'), true)
    assert.equal(matchesSearch('', null), true)
    assert.equal(matchesSearch('xyz', 'abc', null), false)
  })

  check('PLE: nombre oficial del archivo y número de formato', () => {
    const name = pleFileName({ ruc: '20123456789', year: 2026, month: 3, bookCode: '050100', hasContent: true })
    assert.equal(name, 'LE2012345678920260300050100001111.txt')
    assert.equal(
      pleFileName({ ruc: '20123456789', year: 2026, month: 3, bookCode: '060100', hasContent: false, currency: 'USD' }),
      'LE2012345678920260300060100001021.txt',
    )
    assert.equal(pleFormatLabel('140100'), '14.1')
    assert.equal(pleFormatLabel('050300'), '5.3')
    assert.equal(isReplacedBySire('140100'), true)
    assert.equal(isReplacedBySire('050100'), false)
  })

  check('SIRE: nombre de 35 caracteres (reemplazo 02 y ajuste 03)', () => {
    const replace = sireFileName({ ruc: '20123456789', year: 2026, month: 10, book: 'RVIE', opportunity: '02', hasContent: true })
    assert.equal(replace, 'LE2012345678920261000140400021112' + '00.txt')
    assert.equal(replace.replace('.txt', '').length, 35)
    const adjust = sireFileName({ ruc: '20123456789', year: 2026, month: 10, book: 'RCE', opportunity: '03', hasContent: true, correlative: 1 })
    assert.equal(adjust, 'LE20123456789202610000804000311' + '1201.txt')
    assert.equal(adjust.replace('.txt', '').length, 35)
  })

  check('SIRE: diferencias de la propuesta en una sola tabla', () => {
    const comparison = {
      periodId: 'p',
      year: 2026,
      month: 10,
      book: 'RVIE' as const,
      fileName: 'x.txt',
      proposalCount: 3,
      appCount: 3,
      matchedCount: 1,
      onlyInProposal: [{ key: 'a', docType: '01', series: 'F001', number: '1', counterpartyDoc: '1', counterpartyName: 'A' }],
      onlyInApp: [{ key: 'b', docType: '01', series: 'F001', number: '2', counterpartyDoc: '2', counterpartyName: 'B' }],
      amountMismatches: [
        { key: 'c', docType: '01', series: 'F001', number: '3', counterpartyDoc: '3', counterpartyName: 'C', field: 'IGV', proposal: '18.00', app: '18.01', difference: '-0.01' },
      ],
      totals: { proposal: { taxableBase: '0', igv: '0', total: '0' }, app: { taxableBase: '0', igv: '0', total: '0' } },
    }
    const rows = flattenSireDifferences(comparison)
    assert.deepEqual(rows.map((r) => r.kind), ['ONLY_PROPOSAL', 'ONLY_APP', 'AMOUNT'])
    assert.equal(new Set(rows.map((r) => r.rowKey)).size, 3)
    assert.equal(sireDifferenceCount(comparison), 3)
  })

  check('Registros: totales sin anulados y caja/bancos', () => {
    const t = summarizeRegister([
      { taxableBase: '100.00', igvAmount: '18.00', totalAmount: '118.00', status: 'PAID' },
      { taxableBase: '200.10', igvAmount: '36.02', totalAmount: '236.12', status: 'PENDING' },
      { taxableBase: '999', igvAmount: '1', totalAmount: '1000', status: 'CANCELLED' },
    ])
    assert.deepEqual(t, { count: 2, cancelled: 1, taxableBase: 300.1, igv: 54.02, total: 354.12 })
    const m = summarizeTreasury([
      { movementType: 'IN', amount: '500.00' },
      { movementType: 'TRANSFER_IN', amount: '100.00' },
      { movementType: 'OUT', amount: '-250.50' },
      { movementType: 'OUT', amount: '999', status: 'CANCELLED' },
    ])
    assert.deepEqual(m, { inflow: 600, outflow: 250.5, net: 349.5, count: 3 })
  })

  check('Libro mayor: saldo con signo deudor / acreedor', () => {
    assert.deepEqual(balanceNature('1200.50'), { amount: 1200.5, nature: 'Deudor' })
    assert.deepEqual(balanceNature('-80'), { amount: 80, nature: 'Acreedor' })
    assert.deepEqual(balanceNature('0.00'), { amount: 0, nature: 'Saldado' })
  })

  check('CPE: plazos de 3 y 7 días y estado del plazo', () => {
    assert.equal(addDaysIso('2026-12-30', 3), '2027-01-02')
    assert.equal(cpeSendDeadline('FACTURA', '2026-11-20'), '2026-11-23')
    assert.equal(cpeSendDeadline('NOTA_CREDITO', '2026-11-20'), '2026-11-23')
    assert.equal(cpeSendDeadline('BOLETA', '2026-11-20'), '2026-11-27')
    assert.equal(cpeSendDeadline('RESUMEN_DIARIO', '2026-11-20'), '2026-11-27')
    assert.equal(cpeSendDeadline('OTRO', '2026-11-20'), null)
    assert.equal(cpeDeadlineState('SENT', '2026-11-23', '2026-11-24'), 'overdue')
    assert.equal(cpeDeadlineState('SIMULATED', '2026-11-23', '2026-11-24'), 'overdue')
    assert.equal(cpeDeadlineState('SENT', '2026-11-23', '2026-11-23'), 'due-today')
    assert.equal(cpeDeadlineState('ACCEPTED', '2026-11-23', '2026-12-01'), 'settled')
    assert.equal(daysLeftToVoid('2026-11-25', '2026-12-01'), 1)
    assert.equal(daysLeftToVoid('2026-11-20', '2026-12-01'), -4)
  })

  check('CPE: simulador prohibido en producción y regla NC/ND 2027', () => {
    assert.notEqual(validateProviderEnvironment('MOCK', false), '')
    assert.equal(validateProviderEnvironment('MOCK', true), '')
    assert.equal(validateProviderEnvironment('NUBEFACT', false), '')
    assert.equal(requiresSingleReference('2026-12-31'), false)
    assert.equal(requiresSingleReference('2027-01-01'), true)
  })

  check('Registro CPE: «Simulado» nunca se muestra como aceptado; vencidos', () => {
    assert.equal(cpeLogStatusGroup({ sunatStatus: 'SIMULATED' }), 'SIMULATED')
    assert.equal(cpeLogStatusGroup({ sunatStatus: 'ACCEPTED', isSimulated: true }), 'SIMULATED')
    assert.equal(cpeLogStatusGroup({ sunatStatus: 'OBSERVED' }), 'ACCEPTED')
    assert.equal(cpeLogStatusGroup({ sunatStatus: 'REGISTERED' }), 'PENDING')
    assert.equal(cpeLogDeadline(log({ sendDeadline: '2026-11-25' })), '2026-11-25')
    assert.equal(cpeLogDeadline(log({ documentKind: 'BOLETA' })), '2026-11-27')
    const t = summarizeCpeLogs(
      [
        log({ id: '1', sunatStatus: 'ACCEPTED' }),
        log({ id: '2', sunatStatus: 'SIMULATED' }),
        log({ id: '3', sunatStatus: 'REJECTED' }),
        log({ id: '4', sunatStatus: 'SENT', createdAt: '2026-11-30T10:00:00.000Z' }),
      ],
      '2026-12-01',
    )
    assert.deepEqual(t, { total: 4, simulated: 1, accepted: 1, rejected: 1, pending: 1, overdue: 2 })
    assert.equal(
      cpeLogResponse(log({ sunatResponseCode: '2335', sunatResponseMessage: 'Documento rechazado' })),
      '2335 — Documento rechazado',
    )
    assert.equal(cpeLogResponse(log({ cdrReference: 'R-1' })), 'R-1')
  })

  check('CPE: solo se emiten notas vigentes sin envío previo (o rechazadas)', () => {
    assert.equal(isCpeNoteEmittable({ status: 'ACTIVE', electronicStatus: null }), true)
    assert.equal(isCpeNoteEmittable({ status: 'ACTIVE', electronicStatus: 'REJECTED' }), true)
    assert.equal(isCpeNoteEmittable({ status: 'ACTIVE', electronicStatus: 'SIMULATED' }), false)
    assert.equal(isCpeNoteEmittable({ status: 'ACTIVE', electronicStatus: 'ACCEPTED' }), false)
    assert.equal(isCpeNoteEmittable({ status: 'CANCELLED', electronicStatus: null }), false)
  })

  check('SOL: estados simulados y error 422 por falta de clave de cifrado', () => {
    assert.equal(solStatusLabel('SIMULATED'), 'Simulado')
    assert.equal(solStatusLabel('ACCEPTED'), 'Simulado')
    assert.equal(solStatusLabel('MANUAL_PENDING'), 'Pendiente de carga manual en SOL')
    assert.equal(httpStatusOf({ response: { status: 422 } }), 422)
    assert.equal(httpStatusOf(new Error('x')), null)
    assert.equal(isSecretsKeyMissing({ response: { status: 422 } }), true)
    assert.equal(isSecretsKeyMissing({ response: { status: 400 } }), false)
  })

  check('Registros: NC negativa resta; débito neto dic-2026 = 216', () => {
    const t = summarizeRegister([
      { taxableBase: '1000.00', igvAmount: '180.00', totalAmount: '1180.00', status: 'ACTIVE' },
      { taxableBase: '200.00', igvAmount: '36.00', totalAmount: '236.00', status: 'ACTIVE' },
      { taxableBase: '100.00', igvAmount: '18.00', totalAmount: '118.00', status: 'ACTIVE' },
      { taxableBase: '-100.00', igvAmount: '-18.00', totalAmount: '-118.00', status: 'ACTIVE' },
    ])
    assert.deepEqual(t, { count: 4, cancelled: 0, taxableBase: 1200, igv: 216, total: 1416 })
  })

  check('Libro mayor: saldo anterior + movimiento = saldo final', () => {
    assert.deepEqual(ledgerAccountSummary({ openingBalance: '4473.00', totalDebit: '100.00', totalCredit: '60.00', balance: '4513.00' }), {
      opening: 4473,
      movement: 40,
      closing: 4513,
      consistent: true,
    })
    assert.deepEqual(ledgerAccountSummary({ openingBalance: '-721.00', totalDebit: '0', totalCredit: '108.50', balance: '-829.50' }), {
      opening: -721,
      movement: -108.5,
      closing: -829.5,
      consistent: true,
    })
    assert.equal(ledgerAccountSummary({ totalDebit: '10', totalCredit: '0', balance: '10' }).opening, 0)
  })

  check('Textos: plurales, tramo PLE y auditoría sin códigos crudos', () => {
    assert.equal(countLabel(1, 'nota', 'notas'), '1 nota')
    assert.equal(countLabel(1500, 'nota', 'notas'), '1,500 notas')
    assert.equal(PLE_BRACKET_LABELS.HASTA_300_UIT, 'Hasta 300 UIT')
    assert.equal(formatAuditSummary('Enero 2035 → CLOSED'), 'Enero 2035 → Cerrado')
    assert.equal(formatAuditSummary('Periodo OPEN (RUC 20601234565)'), 'Periodo Abierto (RUC 20601234565)')
    assert.equal(formatAuditValue('status', 'OPEN'), 'Abierto')
    assert.equal(
      formatAuditValue('before', { id: 'x', status: 'OPEN', isActive: true }),
      'Estado: Abierto · Activo: Sí',
    )
  })

  console.log(`PASS ${passed} reglas de tributos, libros electrónicos y CPE`)
}
