import assert from 'node:assert/strict'
import { computeDocumentTotals, computeOrderBalance, suggestUnitPrice } from '@modules/produccion/domain/produccion-pricing'
import { buildProduccionCode, codePartyFromName } from '@modules/produccion/domain/produccion-code'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  const lines = [
    { quantity: 2, unitPrice: 500 },
    { quantity: 1, unitPrice: 1200, discountPercent: 10 },
  ]
  check('Producción: totales con IGV', () => {
    assert.deepEqual(
      computeDocumentTotals({ lines, discountAmount: 80, igvEnabled: true, igvPercent: 18, depositPercent: 50 }),
      { grossSubtotal: 2080, subtotal: 2000, igv: 360, total: 2360, suggestedDeposit: 1180 },
    )
  })
  check('Producción: totales sin IGV', () => {
    const r = computeDocumentTotals({ lines, discountAmount: 80, igvEnabled: false, igvPercent: 18, depositPercent: 50 })
    assert.equal(r.igv, 0)
    assert.equal(r.total, 2000)
  })
  check('Producción: precio sugerido', () => {
    assert.equal(suggestUnitPrice(500, 30, null), 650)
    assert.equal(suggestUnitPrice(500, 30, 3.75), 173.33)
    assert.throws(() => suggestUnitPrice(500, 30, 0))
    assert.throws(() => suggestUnitPrice(500, 30, -1))
  })

  const payments = [
    { kind: 'DEPOSIT' as const, amount: 1180, status: 'PAID' as const },
    { kind: 'PARTIAL' as const, amount: 500, status: 'VOID' as const },
    { kind: 'PARTIAL' as const, amount: 200, status: 'PAID' as const },
  ]
  check('Producción: saldo suma PAID e ignora VOID', () => {
    assert.deepEqual(computeOrderBalance(2360, payments), { paid: 1380, pending: 980, paidPercent: 58.47 })
  })
  check('Producción: REFUND resta', () => {
    const r = computeOrderBalance(2360, [...payments, { kind: 'REFUND', amount: 100, status: 'PAID' }])
    assert.equal(r.paid, 1280)
    assert.equal(r.pending, 1080)
  })
  check('Producción: total 0 da 0% y sobrepago es negativo', () => {
    assert.equal(computeOrderBalance(0, payments).paidPercent, 0)
    assert.equal(computeOrderBalance(1000, [{ kind: 'DEPOSIT', amount: 1200, status: 'PAID' }]).pending, -200)
  })

  check('Producción: construye códigos', () => {
    assert.equal(buildProduccionCode({ prefix: 'PED', year: 2026, party: 'Quispe', seq: 7 }), 'PED-2026-QUISPE-0007')
    assert.equal(buildProduccionCode({ prefix: 'COT', year: 2026, party: 'Quispe', seq: 12, suffix: 'V2' }), 'COT-2026-QUISPE-0012-V2')
    assert.equal(buildProduccionCode({ prefix: 'MUE', party: 'Comedor', seq: 4 }), 'MUE-COMEDOR-0004')
    assert.equal(buildProduccionCode({ prefix: 'OT', year: null, party: '', seq: 12345 }), 'OT-12345')
  })
  check('Producción: normaliza y limita la parte a 12 caracteres', () => {
    assert.equal(buildProduccionCode({ prefix: 'PED', year: 2026, party: 'Peña-Núñez Hnos. SAC', seq: 1 }), 'PED-2026-PENANUNEZHNO-0001')
  })
  check('Producción: codePartyFromName', () => {
    assert.equal(codePartyFromName('Maderera San José S.A.C.', true), 'MADERERA')
    assert.equal(codePartyFromName('La Casa del Mueble SAC', true), 'CASA')
    assert.equal(codePartyFromName('Ana Pérez Quispe', false), 'PEREZ')
    assert.equal(codePartyFromName('Juan Carlos Pérez Quispe', false), 'PEREZ')
    assert.equal(codePartyFromName('Pérez Quispe', false), 'QUISPE')
    assert.equal(codePartyFromName('Quispe', false), 'QUISPE')
    assert.equal(codePartyFromName('  ', false), 'SN')
    assert.equal(codePartyFromName('', true), 'SN')
    assert.equal(codePartyFromName('!!! ---', false), 'SN')
    assert.equal(codePartyFromName('123', true), 'N123')
    assert.equal(codePartyFromName('Ana 1234567890123', false), 'N12345678901')
  })
  check('Producción: tokens legales SCRL/SAS/LTDA/SACA se omiten', () => {
    assert.equal(codePartyFromName('SAS Maderas', true), 'MADERAS')
    assert.equal(codePartyFromName('Ltda Muebles', true), 'MUEBLES')
  })

  console.log(`${passed} checks passed`)
}
