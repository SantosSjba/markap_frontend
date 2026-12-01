import assert from 'node:assert/strict'
import { validateReopenReason } from '@modules/contabilidad/features/cierre/domain/closing.types'
import {
  previewNextNumber,
  validateDocumentSeries,
} from '@modules/contabilidad/features/configuracion/domain/series-validator'
import {
  formatAmount,
  formatContabilidadDate,
  formatRate,
  periodName,
} from '@modules/contabilidad/presentation/utils/contabilidad-format'
import { entryNumberLabel, sourceRoute } from '@modules/contabilidad/features/asientos/presentation/labels'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Reapertura exige motivo de al menos 10 caracteres', () => {
    assert.ok(validateReopenReason(''))
    assert.ok(validateReopenReason('   corto  '))
    assert.equal(validateReopenReason('Falta registrar una compra'), null)
  })

  check('Series: F para facturas y notas, B para boletas, 4 caracteres', () => {
    assert.equal(validateDocumentSeries('SALES_INVOICE', 'f001'), null)
    assert.equal(validateDocumentSeries('SALES_CREDIT_NOTE', 'FC01'), null)
    assert.equal(validateDocumentSeries('SALES_RECEIPT', 'B001'), null)
    assert.ok(validateDocumentSeries('SALES_RECEIPT', 'F001'))
    assert.ok(validateDocumentSeries('SALES_INVOICE', 'B001'))
    assert.ok(validateDocumentSeries('SALES_INVOICE', 'F01'))
    assert.ok(validateDocumentSeries('SALES_INVOICE', 'F-01'))
    assert.equal(previewNextNumber('F001', 41, 8), 'F001-00000042')
  })

  check('Formatos: dd/mm/aaaa, miles, TC con 3 decimales y «Octubre 2026»', () => {
    assert.equal(formatContabilidadDate('2026-10-05'), '05/10/2026')
    assert.equal(formatContabilidadDate(null), '—')
    assert.equal(formatAmount('1234567.5'), '1,234,567.50')
    assert.equal(formatRate('3.7'), '3.700')
    assert.equal(periodName(2026, 10), 'Octubre 2026')
  })

  check('Asiento: número «Borrador» sin correlativo y enlace al documento de origen', () => {
    assert.equal(entryNumberLabel({ entryNumber: 0, status: 'DRAFT' }), 'Borrador')
    assert.equal(entryNumberLabel({ entryNumber: 15, status: 'POSTED' }), 'N° 15')
    assert.deepEqual(sourceRoute('PURCHASE_INVOICE', 'abc'), { path: '/contabilidad/compras/facturas', query: { id: 'abc' } })
    assert.equal(sourceRoute(null, null), null)
  })

  console.log(`contabilidad-rules: ${passed} pruebas OK`)
}
