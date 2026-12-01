import assert from 'node:assert/strict'
import {
  allowedPaymentKinds,
  defaultPaymentKind,
  deliveryLineDrafts,
  diffOrderHeader,
  paymentAmountError,
  paymentPrefill,
  readDecisionRequired,
  validateDeliveryLines,
  weekRange,
} from '@modules/produccion/features/ventas/domain/order-rules'

const line = (id: string, quantity: number, pendingQty: number, sortOrder = 0) => ({
  id,
  description: `Mueble ${id}`,
  furnitureCode: `MUE-${id}`,
  fromStock: false,
  quantity,
  pendingQty,
  sortOrder,
})

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Semana: lunes a domingo', () => {
    assert.deepEqual(weekRange('2026-11-24'), { from: '2026-11-23', to: '2026-11-29' })
    assert.deepEqual(weekRange('2026-11-29'), { from: '2026-11-23', to: '2026-11-29' })
    assert.deepEqual(weekRange('2026-12-31'), { from: '2026-12-28', to: '2027-01-03' })
  })

  check('Entrega: pendiente precargado; edición suma lo propio al máximo', () => {
    const lines = [line('b', 3, 0, 2), line('a', 2, 2, 1)]
    const create = deliveryLineDrafts(lines)
    assert.deepEqual(
      create.map((r) => [r.orderLineId, r.max, r.quantity]),
      [
        ['a', 2, 2],
        ['b', 0, 0],
      ],
    )
    const edit = deliveryLineDrafts(lines, [{ orderLineId: 'b', quantity: 1 }])
    assert.deepEqual(
      edit.map((r) => [r.orderLineId, r.max, r.quantity]),
      [
        ['a', 2, 0],
        ['b', 1, 1],
      ],
    )
  })

  check('Entrega: valida cantidades, omite ceros y exige al menos una', () => {
    const rows = deliveryLineDrafts([line('a', 2, 2), line('b', 3, 1, 1)])
    let v = validateDeliveryLines(rows)
    assert.deepEqual(v.lines, [
      { orderLineId: 'a', quantity: 2 },
      { orderLineId: 'b', quantity: 1 },
    ])
    assert.equal(v.error, '')
    rows[0]!.quantity = 0
    rows[1]!.quantity = ''
    v = validateDeliveryLines(rows)
    assert.equal(v.lines.length, 0)
    assert.ok(v.error)
    rows[0]!.quantity = 3
    rows[1]!.quantity = -1
    v = validateDeliveryLines(rows)
    assert.equal(v.lineErrors.a, 'Máximo 2')
    assert.ok(v.lineErrors.b)
    assert.equal(v.error, '')
  })

  check('Pago: adelanto precargado solo sin adelanto; saldo y devolución', () => {
    const base = { suggestedDeposit: 500, paid: 100, pending: 900, hasDeposit: false }
    assert.equal(paymentPrefill('DEPOSIT', base), 400)
    assert.equal(paymentPrefill('DEPOSIT', { ...base, hasDeposit: true }), null)
    assert.equal(paymentPrefill('DEPOSIT', { ...base, paid: 600 }), null)
    assert.equal(paymentPrefill('BALANCE', base), 900)
    assert.equal(paymentPrefill('REFUND', base), 100)
    assert.equal(paymentPrefill('PARTIAL', base), null)
    assert.equal(defaultPaymentKind({ status: 'PENDING', hasDeposit: false }), 'DEPOSIT')
    assert.equal(defaultPaymentKind({ status: 'CONFIRMED', hasDeposit: true }), 'PARTIAL')
    assert.equal(defaultPaymentKind({ status: 'CANCELLED', hasDeposit: true }), 'REFUND')
  })

  check('Pago: monto vacío es error; devolución con tope en lo cobrado', () => {
    assert.ok(paymentAmountError(null, 'DEPOSIT', 0))
    assert.ok(paymentAmountError(0, 'PARTIAL', 0))
    assert.equal(paymentAmountError(10, 'PARTIAL', 0), '')
    assert.equal(paymentAmountError(500, 'REFUND', 500), '')
    assert.ok(paymentAmountError(500.01, 'REFUND', 500))
  })

  check('Cabecera: el PATCH lleva solo lo que cambió', () => {
    const o = {
      clientId: 'c1',
      currency: 'PEN' as const,
      exchangeRate: null,
      igvEnabled: true,
      depositPercent: 50,
      promisedDeliveryAt: '2026-12-01T05:00:00.000Z',
      notes: null,
    }
    const same = {
      clientId: 'c1',
      currency: 'PEN' as const,
      exchangeRate: null,
      igvEnabled: true,
      depositPercent: 50,
      promisedDeliveryAt: '2026-12-01',
      notes: null,
    }
    assert.deepEqual(diffOrderHeader(o, same), {})
    assert.deepEqual(diffOrderHeader(o, { ...same, notes: 'Hola', promisedDeliveryAt: '2026-12-05' }), {
      notes: 'Hola',
      promisedDeliveryAt: '2026-12-05',
    })
    assert.deepEqual(diffOrderHeader(o, { ...same, currency: 'USD', exchangeRate: 3.75 }), {
      currency: 'USD',
      exchangeRate: 3.75,
    })
  })

  check('409 de decisión: se lee del cuerpo de la respuesta', () => {
    const e = { response: { status: 409, data: { requiresRefundDecision: true, paid: 500, currency: 'PEN' } } }
    assert.deepEqual(readDecisionRequired(e), { requiresRefundDecision: true, paid: 500, currency: 'PEN' })
    assert.equal(readDecisionRequired({ response: { status: 409, data: { message: 'x' } } }), null)
    assert.equal(readDecisionRequired({ response: { status: 400, data: { requiresBalanceOverride: true } } }), null)
    assert.equal(readDecisionRequired(new Error('x')), null)
  })

  check('Pago: tipos permitidos según estado y saldo', () => {
    const b = (paid: number, pending: number) => ({ paid, pending })
    assert.deepEqual(allowedPaymentKinds({ status: 'CONFIRMED', balance: b(0, 1000) }), ['DEPOSIT', 'PARTIAL', 'BALANCE'])
    assert.deepEqual(allowedPaymentKinds({ status: 'CONFIRMED', balance: b(100, 900) }), ['DEPOSIT', 'PARTIAL', 'BALANCE', 'REFUND'])
    assert.deepEqual(allowedPaymentKinds({ status: 'DELIVERED', balance: b(800, 200) }), ['DEPOSIT', 'PARTIAL', 'BALANCE', 'REFUND'])
    assert.deepEqual(allowedPaymentKinds({ status: 'DELIVERED', balance: b(1000, 0) }), ['REFUND'])
    assert.deepEqual(allowedPaymentKinds({ status: 'CANCELLED', balance: b(300, 700) }), ['REFUND'])
    assert.deepEqual(allowedPaymentKinds({ status: 'CANCELLED', balance: b(0, 1000) }), [])
  })

  check('Entrega: al refrescar el pedido se recalcula el máximo y se conserva lo escrito', () => {
    const existing = [{ orderLineId: 'a', quantity: 1 }]
    const first = deliveryLineDrafts([line('a', 4, 1)], existing)
    assert.deepEqual([first[0]!.max, first[0]!.quantity], [2, 1])
    first[0]!.quantity = 2
    const refreshed = deliveryLineDrafts([line('a', 4, 3)], existing, first)
    assert.deepEqual([refreshed[0]!.max, refreshed[0]!.quantity], [4, 2])
  })

  console.log(`Producción · pedidos y entregas: ${passed} pruebas OK`)
}
