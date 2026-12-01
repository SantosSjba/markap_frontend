import assert from 'node:assert/strict'
import {
  CALENDAR_ORIGINS,
  calendarDay,
  linkTarget,
  toCalendarEntry,
} from '@modules/produccion/features/calendario/presentation/calendar-entries'
import { DOCUMENT_LINK_FIELD } from '@modules/produccion/features/documentos/domain/document.types'
import type { ProduccionCalendarFeedItem } from '@modules/produccion/features/calendario/domain/calendar.types'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }
  const item = (over: Partial<ProduccionCalendarFeedItem>): ProduccionCalendarFeedItem => ({
    id: 'WO_END:w1',
    source: 'WO_END',
    title: 'Fin OT',
    date: '2026-11-20T00:00:00.000Z',
    allDay: true,
    link: { kind: 'workOrder', id: 'w1' },
    meta: { code: 'OT-0001', clientName: 'Ana' },
    ...over,
  })

  check('Fecha a medianoche UTC conserva su día; con hora se ubica en Lima', () => {
    assert.equal(calendarDay('2026-11-20T00:00:00.000Z'), '2026-11-20')
    assert.equal(calendarDay('2026-11-21T01:00:00.000Z'), '2026-11-20')
  })
  check('Cada origen del feed tiene su entrada de leyenda', () => {
    assert.deepEqual(
      CALENDAR_ORIGINS.map((o) => o.id),
      ['MANUAL', 'WO_START', 'WO_END', 'DELIVERY', 'QUOTE_EXPIRY', 'BALANCE_DUE'],
    )
  })
  check('Entrada de calendario: día, hora, tono y subtítulo', () => {
    const e = toCalendarEntry(item({}))
    assert.equal(e.start, '2026-11-20')
    assert.equal(e.time, null)
    assert.equal(e.tone, 'purple')
    assert.equal(e.subtitle, 'OT-0001 · Ana')
    const t = toCalendarEntry(item({ source: 'DELIVERY', allDay: false, date: '2026-11-20T15:30:00.000Z' }))
    assert.equal(t.time, '10:30')
  })
  check('Vínculos del feed apuntan a la ficha correcta', () => {
    assert.deepEqual(linkTarget(item({})), { name: 'produccion-ot-detalle', params: { id: 'w1' } })
    assert.deepEqual(linkTarget(item({ source: 'BALANCE_DUE', link: { kind: 'order', id: 'o1' } })), {
      name: 'produccion-ventas-pedido-detalle',
      params: { id: 'o1' },
      query: { tab: 'pagos' },
    })
    assert.equal(linkTarget(item({ source: 'MANUAL', link: { kind: null, id: null } })), null)
  })
  check('Campos de vínculo de documentos', () => {
    assert.equal(DOCUMENT_LINK_FIELD.workOrder, 'workOrderId')
    assert.equal(Object.keys(DOCUMENT_LINK_FIELD).length, 5)
  })
  return passed
}
