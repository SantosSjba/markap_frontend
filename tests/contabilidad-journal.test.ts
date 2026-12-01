import assert from 'node:assert/strict'
import {
  defaultEntryDate,
  hasAmount,
  isDateInPeriod,
  isJournalBalanced,
  journalBalanceState,
  journalDifference,
  linesToBody,
  parsePenInput,
  sumLineAmounts,
} from '@modules/contabilidad/features/asientos/domain/journal.utils'
import type { JournalLineFormRow } from '@modules/contabilidad/features/asientos/domain/journal.types'

function line(partial: Partial<JournalLineFormRow>): JournalLineFormRow {
  return {
    key: Math.random().toString(36),
    accountId: 'acc',
    debit: '',
    credit: '',
    foreignCurrency: '',
    foreignAmount: '',
    exchangeRate: '',
    costCenterId: '',
    auxiliaryRuc: '',
    auxiliaryDoc: '',
    description: '',
    ...partial,
  }
}

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('parsePenInput acepta número y texto (sin TypeError)', () => {
    assert.equal(parsePenInput(150), 150)
    assert.equal(parsePenInput(10.005), 10.01)
    assert.equal(parsePenInput('150.5'), 150.5)
    assert.equal(parsePenInput('150,5'), 150.5)
    assert.equal(parsePenInput('1,234.56'), 1234.56)
    assert.equal(parsePenInput('1.234,56'), 1234.56)
    assert.equal(parsePenInput(''), 0)
    assert.equal(parsePenInput('   '), 0)
    assert.equal(parsePenInput(null), 0)
    assert.equal(parsePenInput(undefined), 0)
    assert.ok(Number.isNaN(parsePenInput('abc')))
    assert.ok(Number.isNaN(parsePenInput(-5)))
    assert.ok(Number.isNaN(parsePenInput('-5')))
  })

  check('hasAmount: solo importes mayores que cero', () => {
    assert.equal(hasAmount(0), false)
    assert.equal(hasAmount(''), false)
    assert.equal(hasAmount('0.00'), false)
    assert.equal(hasAmount(12), true)
    assert.equal(hasAmount('12'), true)
  })

  check('Totales con importes numéricos (inputs type=number) y de texto', () => {
    const lines = [line({ debit: 100 }), line({ credit: '60' }), line({ credit: 40.0 })]
    assert.deepEqual(sumLineAmounts(lines), { totalDebit: 100, totalCredit: 100 })
  })

  check('Formulario vacío no está «cuadrado»', () => {
    const { totalDebit, totalCredit } = sumLineAmounts([line({}), line({})])
    assert.equal(isJournalBalanced(totalDebit, totalCredit), false)
    assert.equal(journalBalanceState(totalDebit, totalCredit), 'empty')
  })

  check('Cuadrado solo con total > 0 y Debe = Haber', () => {
    assert.equal(isJournalBalanced(100, 100), true)
    assert.equal(journalBalanceState(100, 100), 'balanced')
    assert.equal(isJournalBalanced(100, 99.99), false)
    assert.equal(journalBalanceState(100, 0), 'unbalanced')
    assert.equal(journalDifference(100, 99.99), 0.01)
  })

  check('linesToBody envía números y omite la moneda extranjera sin importe', () => {
    const [a, b] = linesToBody([
      line({ debit: '1,180.00', foreignCurrency: 'USD', foreignAmount: '', exchangeRate: '3.75' }),
      line({ credit: 1180, foreignCurrency: 'USD', foreignAmount: 314.67, exchangeRate: '3,750' }),
    ])
    assert.equal(a!.debit, 1180)
    assert.equal(a!.credit, 0)
    assert.equal(a!.foreignCurrency, null)
    assert.equal(a!.exchangeRate, null)
    assert.equal(b!.credit, 1180)
    assert.equal(b!.foreignCurrency, 'USD')
    assert.equal(b!.foreignAmount, 314.67)
    assert.equal(b!.exchangeRate, 3.75)
  })

  check('Fecha sugerida dentro del periodo activo', () => {
    assert.equal(defaultEntryDate(2026, 12, '2026-12-01'), '2026-12-01')
    assert.equal(defaultEntryDate(2026, 10, '2026-12-01'), '2026-10-31')
    assert.equal(defaultEntryDate(2027, 1, '2026-12-01'), '2027-01-01')
    assert.equal(defaultEntryDate(2028, 2, '2026-12-01'), '2028-02-01')
    assert.equal(isDateInPeriod('2026-10-15', 2026, 10), true)
    assert.equal(isDateInPeriod('2026-11-01', 2026, 10), false)
  })

  console.log(`contabilidad-journal: ${passed} pruebas OK`)
}
