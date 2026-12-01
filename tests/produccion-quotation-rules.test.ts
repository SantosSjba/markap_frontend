import assert from 'node:assert/strict'
import {
  addDaysToIsoDate,
  catalogPrefillPrice,
  lineMarginPercent,
  parsePriceInput,
  quotationBaseCode,
} from '@modules/produccion/features/ventas/domain/quotation-rules'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Cotización: precio de catálogo en la misma moneda', () => {
    assert.equal(
      catalogPrefillPrice({ referencePrice: 1500, referenceCurrency: 'USD', quotationCurrency: 'USD', baseCurrency: 'PEN', exchangeRate: null }),
      1500,
    )
  })
  check('Cotización: precio de catálogo en base convertido con TC (precio / TC)', () => {
    assert.equal(
      catalogPrefillPrice({ referencePrice: 1000, referenceCurrency: 'PEN', quotationCurrency: 'USD', baseCurrency: 'PEN', exchangeRate: 3.75 }),
      266.67,
    )
  })
  check('Cotización: sin TC no se precarga el precio (nunca TC implícito)', () => {
    assert.equal(
      catalogPrefillPrice({ referencePrice: 1000, referenceCurrency: 'PEN', quotationCurrency: 'USD', baseCurrency: 'PEN', exchangeRate: null }),
      null,
    )
    // Mueble en moneda extranjera distinta de la cotización: tampoco se convierte
    assert.equal(
      catalogPrefillPrice({ referencePrice: 900, referenceCurrency: 'EUR', quotationCurrency: 'USD', baseCurrency: 'PEN', exchangeRate: 3.75 }),
      null,
    )
  })

  check('Cotización: margen de línea sin TC es null', () => {
    assert.equal(
      lineMarginPercent({ netUnitPrice: 300, estimatedUnitCost: 500, quotationCurrency: 'USD', baseCurrency: 'PEN', exchangeRate: null }),
      null,
    )
    const m = lineMarginPercent({ netUnitPrice: 300, estimatedUnitCost: 900, quotationCurrency: 'USD', baseCurrency: 'PEN', exchangeRate: 4 })
    assert.ok(m != null && Math.abs(m - 25) < 1e-9)
    assert.equal(
      lineMarginPercent({ netUnitPrice: 300, estimatedUnitCost: null, quotationCurrency: 'PEN', baseCurrency: 'PEN', exchangeRate: null }),
      null,
    )
  })

  check('Cotización: precio vacío no es 0; código base y fechas', () => {
    assert.equal(parsePriceInput(''), null)
    assert.equal(parsePriceInput('  '), null)
    assert.equal(parsePriceInput('abc'), null)
    assert.equal(parsePriceInput('12,5'), 12.5)
    assert.equal(parsePriceInput('0'), 0)
    assert.equal(quotationBaseCode('COT-2026-QUISPE-0001-V3'), 'COT-2026-QUISPE-0001')
    assert.equal(addDaysToIsoDate('2026-12-25', 15), '2027-01-09')
  })

  console.log(`Producción · cotizaciones: ${passed} pruebas OK`)
}
