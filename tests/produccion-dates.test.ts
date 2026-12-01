import assert from 'node:assert/strict'
import {
  formatProduccionDate,
  formatProduccionDateTime,
  isDateOnly,
  produccionDay,
  produccionTime,
} from '@modules/produccion/presentation/utils/produccion-dates'
import { calendarDay } from '@modules/produccion/features/calendario/presentation/calendar-entries'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Medianoche UTC y YYYY-MM-DD son fechas sin hora', () => {
    assert.equal(isDateOnly('2026-11-20T00:00:00.000Z'), true)
    assert.equal(isDateOnly('2026-11-20'), true)
    assert.equal(isDateOnly('2026-11-21T01:00:00.000Z'), false)
  })
  check('Día de Producción: medianoche UTC conserva su día; con hora, el día en Lima', () => {
    assert.equal(produccionDay('2026-11-20T00:00:00.000Z'), '2026-11-20')
    // 01:00 UTC del 21 = 20:00 del 20 en Lima
    assert.equal(produccionDay('2026-11-21T01:00:00.000Z'), '2026-11-20')
    assert.equal(produccionDay('2026-11-21T15:00:00.000Z'), '2026-11-21')
    assert.equal(calendarDay('2026-11-21T01:00:00.000Z'), '2026-11-20')
  })
  check('Hora en Lima solo cuando el valor tiene hora', () => {
    assert.equal(produccionTime('2026-11-20T00:00:00.000Z'), null)
    assert.equal(produccionTime('2026-11-21T01:30:00.000Z'), '20:30')
  })
  check('formatProduccionDate / formatProduccionDateTime', () => {
    assert.equal(formatProduccionDate(null), '—')
    assert.equal(formatProduccionDateTime(undefined), '—')
    const d = formatProduccionDate('2026-11-21T01:30:00.000Z')
    assert.match(d, /20/)
    assert.match(d, /2026/)
    assert.equal(formatProduccionDateTime('2026-11-21T01:30:00.000Z'), `${d}, 20:30`)
    assert.equal(
      formatProduccionDateTime('2026-11-20T00:00:00.000Z'),
      formatProduccionDate('2026-11-20T00:00:00.000Z'),
    )
  })
  console.log(`produccion-dates: ${passed} pruebas OK`)
}
