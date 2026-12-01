import assert from 'node:assert/strict'
import {
  buildTableroColumns,
  consumptionDraftsFromProposal,
  consumptionItems,
  consumptionQtyError,
  defaultProducedQty,
  deviationClass,
  deviationPercent,
  deviationTone,
  exceedsAvailable,
  expenseAmountBase,
  expenseRateError,
  formatPercentSigned,
  nextStageLabel,
  returnableMaterials,
  returnQtyError,
  segmentToStatuses,
  statusQueryToSegment,
} from '@modules/produccion/features/taller/domain/work-order-rules'
import type {
  ProduccionWorkOrderConsumption,
  ProduccionWorkOrderListItem,
  ProposeConsumptionLine,
} from '@modules/produccion/features/taller/domain/work-orders.types'

const zero = { materials: 0, labor: 0, extras: 0, total: 0 }
function wo(over: Partial<ProduccionWorkOrderListItem>): ProduccionWorkOrderListItem {
  return {
    id: Math.random().toString(36).slice(2),
    code: 'OT-2026-QUISPE-0001',
    legacyCode: null,
    kind: 'ORDER',
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    clientId: 'c1',
    clientName: 'Quispe',
    orderId: 'o1',
    orderCode: 'PED-2026-QUISPE-0001',
    currentStageKey: 'corte',
    currentStageLabel: 'Corte',
    progressPercent: 25,
    assignedTo: null,
    scheduledStart: null,
    scheduledEnd: null,
    dueAt: null,
    completedAt: null,
    firstLineDescription: 'Mesa',
    firstLineQuantity: 1,
    linesCount: 1,
    furnitureSummary: 'Mesa ×1',
    isOverdue: false,
    estimated: zero,
    actual: zero,
    deviation: zero,
    estimatedTotal: 0,
    actualTotal: 0,
    deviationTotal: 0,
    updatedAt: '2026-11-24T15:00:00.000Z',
    ...over,
  }
}

function proposal(over: Partial<ProposeConsumptionLine>): ProposeConsumptionLine {
  return {
    materialLineId: 'l1',
    materialId: 'm1',
    description: 'Melamina blanca',
    unit: 'pl',
    plannedQty: 3,
    consumedQty: 1,
    proposedQty: 2,
    available: 5,
    notConsumable: false,
    ...over,
  }
}

function consumption(materialId: string, quantity: number): ProduccionWorkOrderConsumption {
  return {
    id: Math.random().toString(36).slice(2),
    materialId,
    materialCode: materialId.toUpperCase(),
    materialName: `Material ${materialId}`,
    unit: 'und',
    quantity,
    unitCost: 10,
    totalCost: quantity * 10,
    kind: quantity < 0 ? 'RETURN' : 'CONSUMPTION',
    stockMovementId: null,
    notes: null,
    consumedAt: '2026-11-24T15:00:00.000Z',
  }
}

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Segmentos: cada segmento pide sus estados; «Todas» va sin filtro', () => {
    assert.equal(segmentToStatuses('all'), undefined)
    assert.deepEqual(segmentToStatuses('pending'), ['PENDING'])
    assert.deepEqual(segmentToStatuses('in-progress'), ['IN_PROGRESS'])
    assert.deepEqual(segmentToStatuses('done'), ['COMPLETED'])
  })

  check('Segmentos: ?status= de rutas antiguas se lee como segmento', () => {
    assert.equal(statusQueryToSegment('IN_PROGRESS'), 'in-progress')
    assert.equal(statusQueryToSegment(['COMPLETED']), 'done')
    assert.equal(statusQueryToSegment('PENDING'), 'pending')
    assert.equal(statusQueryToSegment('CANCELLED'), 'all')
    assert.equal(statusQueryToSegment(undefined), 'all')
  })

  check('Desviación: más caro en rojo, más barato en verde, sin dato neutro', () => {
    assert.equal(deviationTone(12.5), 'over')
    assert.equal(deviationTone(-0.01), 'under')
    assert.equal(deviationTone(0.004), 'neutral')
    assert.equal(deviationTone(null), 'neutral')
    assert.match(deviationClass(1), /error/)
    assert.match(deviationClass(-1), /success/)
    assert.match(deviationClass(undefined), /gray/)
    assert.equal(deviationPercent(1100, 1000), 10)
    assert.equal(deviationPercent(500, 0), null)
    assert.equal(formatPercentSigned(10), '+10 %')
    assert.equal(formatPercentSigned(null), '—')
  })

  check('Propuesta de consumo: precarga lo propuesto; sin material no se consume', () => {
    const drafts = consumptionDraftsFromProposal([
      proposal({}),
      proposal({ materialLineId: 'l2', proposedQty: -1 }),
      proposal({ materialLineId: 'l3', materialId: null, notConsumable: true, proposedQty: 4, available: null }),
      proposal({ materialLineId: 'l4', proposedQty: 0.33333 }),
    ])
    assert.deepEqual(
      drafts.map((d) => [d.quantity, d.notConsumable]),
      [
        ['2', false],
        ['', false],
        ['', true],
        ['0.3333', false],
      ],
    )
    drafts[1]!.quantity = '1,5'
    assert.deepEqual(consumptionItems(drafts), [
      { materialLineId: 'l1', quantity: 2 },
      { materialLineId: 'l2', quantity: 1.5 },
      { materialLineId: 'l4', quantity: 0.3333 },
    ])
  })

  check('Propuesta de consumo: cantidad inválida y aviso de stock negativo', () => {
    const [d] = consumptionDraftsFromProposal([proposal({ available: 1 })])
    assert.equal(consumptionQtyError(d!), '')
    assert.equal(exceedsAvailable(d!), true)
    d!.quantity = 'abc'
    assert.equal(consumptionQtyError(d!), 'Cantidad inválida')
    d!.quantity = ''
    assert.equal(consumptionQtyError(d!), '')
    assert.equal(exceedsAvailable(d!), false)
  })

  check('Devolución: neto consumido por material y tope', () => {
    const r = returnableMaterials([consumption('a', 5), consumption('a', -2), consumption('b', 1), consumption('b', -1)])
    assert.deepEqual(
      r.map((x) => [x.materialId, x.netQty]),
      [['a', 3]],
    )
    assert.equal(returnQtyError('3', 3), '')
    assert.equal(returnQtyError('3.5', 3), 'Máximo 3')
    assert.equal(returnQtyError('-1', 3), 'Cantidad inválida')
  })

  check('Gastos: moneda distinta a la base exige TC; equivalente en base', () => {
    assert.equal(expenseRateError('PEN', 'PEN', ''), '')
    assert.equal(expenseRateError('USD', 'PEN', ''), 'Indica el tipo de cambio del gasto')
    assert.equal(expenseRateError('USD', 'PEN', '0'), 'Indica el tipo de cambio del gasto')
    assert.equal(expenseRateError('USD', 'PEN', '3.75'), '')
    assert.equal(expenseAmountBase(100, 'USD', 'PEN', 3.755), 375.5)
    assert.equal(expenseAmountBase(100, 'USD', 'PEN', null), null)
    assert.equal(expenseAmountBase(99.999, 'PEN', 'PEN', null), 100)
  })

  check('Tablero: pendientes, etapas configuradas, terminadas; canceladas fuera', () => {
    const stages = [
      { stageKey: 'corte', label: 'Corte' },
      { stageKey: 'ensamble', label: 'Ensamble' },
    ]
    const cols = buildTableroColumns(stages, [
      wo({ status: 'PENDING', currentStageKey: null }),
      wo({ currentStageKey: 'corte' }),
      wo({ currentStageKey: 'ensamble' }),
      wo({ currentStageKey: 'laqueado', currentStageLabel: 'Laqueado' }),
      wo({ status: 'COMPLETED' }),
      wo({ status: 'CANCELLED' }),
    ])
    assert.deepEqual(
      cols.map((c) => [c.label, c.items.length]),
      [
        ['Pendientes', 1],
        ['Corte', 1],
        ['Ensamble', 1],
        ['Laqueado', 1],
        ['Terminadas', 1],
      ],
    )
    const recent = buildTableroColumns(stages, [
      wo({ status: 'COMPLETED', completedAt: '2026-11-20T15:00:00.000Z' }),
      wo({ status: 'COMPLETED', completedAt: '2026-09-01T15:00:00.000Z' }),
      wo({ status: 'COMPLETED', completedAt: null }),
    ], '2026-10-26')
    assert.equal(recent[recent.length - 1]!.items.length, 1)
    assert.equal(nextStageLabel(stages, 'corte'), 'Ensamble')
    assert.equal(nextStageLabel(stages, 'ensamble'), null)
  })

  check('Cierre de OT de stock: cantidad producida por defecto = Σ cantidades', () => {
    assert.equal(defaultProducedQty([{ quantity: 3 }, { quantity: 2 }]), 5)
    assert.equal(defaultProducedQty([]), 0)
  })

  console.log(`Producción · taller (OT): ${passed} pruebas OK`)
}
