import assert from 'node:assert/strict'
import {
  asOfLabel,
  formatDmy,
  formatPen,
  formatRatioValue,
  formatStatementAmount,
  periodLabel,
  reportFileName,
  resolveReportWindow,
  selectionSubtitle,
} from '@modules/contabilidad/features/reportes-financieros/domain/report-format'
import {
  financialReportSearchParams,
  isFinancialQueryReady,
} from '@modules/contabilidad/features/reportes-financieros/domain/report-query'
import {
  annullableMovementIds,
  documentLabel,
  formatQuantity,
  formatUnitCost,
  hasDifference,
} from '@modules/contabilidad/features/inventario-contable/domain/inventory-format'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Ratios: unidad de cada indicador con separador de miles', () => {
    assert.equal(formatRatioValue('ratio', '1.2'), '1.20')
    assert.equal(formatRatioValue('percent', '12.5'), '12.50 %')
    assert.equal(formatRatioValue('times', '3.2'), '3.20 veces')
    assert.equal(formatRatioValue('times', '1'), '1.00 vez')
    assert.equal(formatRatioValue('days', '45.4'), '45 días')
    assert.equal(formatRatioValue('days', '1'), '1 día')
    assert.equal(formatRatioValue('percent', '1234.5'), '1,234.50 %')
    assert.equal(formatRatioValue('ratio', null), '—')
    assert.equal(formatRatioValue('days', ''), '—')
  })

  check('Montos: soles con miles y negativos entre paréntesis en los estados', () => {
    assert.equal(formatPen('1234.5'), 'S/ 1,234.50')
    assert.equal(formatPen(null), '—')
    assert.equal(formatStatementAmount('-7250'), '(7,250.00)')
    assert.equal(formatStatementAmount('5570.1'), '5,570.10')
    assert.equal(formatStatementAmount('-0.001'), '0.00')
    assert.equal(formatStatementAmount(null), '—')
  })

  check('Periodos: nombres legibles, nunca AAAA-MM', () => {
    assert.equal(periodLabel(2026, 10), 'Octubre 2026')
    assert.equal(asOfLabel('2026-10-31'), 'Al 31 de octubre de 2026')
    assert.equal(asOfLabel('2026-02-01'), 'Al 1 de febrero de 2026')
    assert.equal(formatDmy('2026-12-01'), '01/12/2026')
    assert.equal(formatDmy(null), '—')
    assert.equal(reportFileName('analisis-financiero', 'Enero – Octubre 2026'), 'analisis-financiero-enero-octubre-2026.xlsx')
  })

  check('Subtítulo del reporte desde la selección del backend', () => {
    const selection = {
      current: { label: 'Octubre 2026', dateTo: '2026-10-31' },
      prior: { label: 'Septiembre 2026', dateTo: '2026-09-30' },
    }
    assert.equal(selectionSubtitle(selection), 'Octubre 2026 · comparado con Septiembre 2026')
    assert.equal(
      selectionSubtitle(selection, { asOf: true }),
      'Al 31 de octubre de 2026 · comparado con al 30 de septiembre de 2026',
    )
    assert.equal(selectionSubtitle({ ...selection, prior: null }, { entityName: 'MARKAP SAC' }), 'Octubre 2026 · MARKAP SAC')
    assert.equal(selectionSubtitle(null), '')
  })

  check('Selector de periodo → alcance contable (mes, acumulado, rango, todo)', () => {
    const ref = { year: 2026, month: 10 }
    const today = '2026-12-01'
    assert.deepEqual(resolveReportWindow('month', { year: 2026, month: 3 }, ref, today), { scope: 'PERIOD', year: 2026, month: 3 })
    assert.deepEqual(resolveReportWindow('year', { year: 2026, month: 3 }, ref, today), { scope: 'YTD', year: 2026, month: 10 })
    assert.deepEqual(resolveReportWindow('year', { year: 2025, month: 3 }, ref, today), { scope: 'YTD', year: 2025, month: 12 })
    assert.deepEqual(
      resolveReportWindow('range', { year: 2026, month: 3, startDate: '2026-03-01', endDate: '2026-04-15' }, ref, today),
      { scope: 'RANGE', year: 2026, month: 4, dateFrom: '2026-03-01', dateTo: '2026-04-15' },
    )
    assert.deepEqual(resolveReportWindow('range', { year: 2026, month: 3 }, ref, today), {
      scope: 'RANGE',
      year: 2026,
      month: 12,
      dateFrom: '2026-01-01',
      dateTo: '2026-12-01',
    })
    assert.equal(resolveReportWindow('all', { year: 2026, month: 3 }, ref, today).dateFrom, '2000-01-01')
  })

  check('Query HTTP de reportes: periodo o rango, sin vacíos', () => {
    const p = financialReportSearchParams(
      { scope: 'YTD', compare: 'PRIOR_YEAR', periodId: 'p1', legalEntityId: 'e1', dateFrom: '2026-01-01' },
      { format: 'FUNCION', method: undefined },
    )
    assert.equal(p.get('periodId'), 'p1')
    assert.equal(p.get('scope'), 'YTD')
    assert.equal(p.get('compare'), 'PRIOR_YEAR')
    assert.equal(p.get('format'), 'FUNCION')
    assert.equal(p.has('dateFrom'), false)
    assert.equal(p.has('method'), false)
    const r = financialReportSearchParams({ scope: 'RANGE', compare: 'NONE', periodId: 'p1', dateFrom: '2026-01-01', dateTo: '2026-02-01' })
    assert.equal(r.has('periodId'), false)
    assert.equal(r.get('dateTo'), '2026-02-01')
    assert.equal(isFinancialQueryReady({ scope: 'PERIOD', compare: 'NONE' }), false)
    assert.equal(isFinancialQueryReady({ scope: 'RANGE', compare: 'NONE', dateFrom: '2026-01-01', dateTo: '2026-01-31' }), true)
    assert.equal(isFinancialQueryReady(null), false)
  })

  check('Inventario: cantidades según la unidad (sin 4 decimales en UN)', () => {
    assert.equal(formatQuantity('12.0000', 'UN'), '12 UN')
    assert.equal(formatQuantity('12.5000', 'un'), '12.5 UN')
    assert.equal(formatQuantity('1500.0000', 'CJ'), '1,500 CJ')
    assert.equal(formatQuantity('12.5', 'KG'), '12.50 KG')
    assert.equal(formatQuantity('0.1255', 'KG'), '0.1255 KG')
    assert.equal(formatQuantity('3', 'UN', { withUnit: false }), '3')
    assert.equal(formatQuantity(null, 'UN'), '—')
    assert.equal(formatUnitCost('12.5'), 'S/ 12.50')
    assert.equal(formatUnitCost('0.12345'), 'S/ 0.1235')
    assert.equal(documentLabel('F001', '123'), 'F001-123')
    assert.equal(documentLabel(null, ''), '—')
    assert.equal(hasDifference('0.004'), false)
    assert.equal(hasDifference('-1.20'), true)
  })

  check('Inventario: solo se anula el último movimiento vigente de cada ítem', () => {
    const ids = annullableMovementIds([
      { id: 'a1', itemId: 'A', status: 'ACTIVE', movementDate: '2026-10-01', createdAt: '2026-10-01T10:00:00Z' },
      { id: 'a2', itemId: 'A', status: 'ACTIVE', movementDate: '2026-10-05', createdAt: '2026-10-05T09:00:00Z' },
      { id: 'a3', itemId: 'A', status: 'ANNULLED', movementDate: '2026-10-09', createdAt: '2026-10-09T09:00:00Z' },
      { id: 'b1', itemId: 'B', status: 'ACTIVE', movementDate: '2026-10-05', createdAt: '2026-10-05T08:00:00Z' },
      { id: 'b2', itemId: 'B', status: 'ACTIVE', movementDate: '2026-10-05', createdAt: '2026-10-05T11:00:00Z' },
    ])
    assert.deepEqual([...ids].sort(), ['a2', 'b2'])
  })

  console.log(`PASS ${passed} pruebas de reportes financieros e inventario contable`)
}
