import assert from 'node:assert/strict'
import { filterComboboxOptions, normalizeSearchText } from '@shared/presentation/components/forms/combobox-filter'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }
  const opts = [
    { value: 'a', label: '1011 Caja' },
    { value: 'b', label: '1041 Cuentas corrientes operativas' },
    { value: 'c', label: '4011 IGV', description: 'Tributos por pagar' },
    { value: 'd', label: '6011 Mercaderías' },
  ]

  check('Combobox: normaliza mayúsculas y tildes', () => {
    assert.equal(normalizeSearchText('MERCADERÍAS'), 'mercaderias')
  })
  check('Combobox: filtra por etiqueta y descripción sin tildes', () => {
    assert.deepEqual(filterComboboxOptions(opts, '1011', '', 100).map((o) => o.value), ['a'])
    assert.deepEqual(filterComboboxOptions(opts, 'mercaderias', '', 100).map((o) => o.value), ['d'])
    assert.deepEqual(filterComboboxOptions(opts, 'tributos', '', 100).map((o) => o.value), ['c'])
    assert.deepEqual(filterComboboxOptions(opts, '  10  ', '', 100).map((o) => o.value), ['a', 'b'])
  })
  check('Combobox: la etiqueta de la opción elegida no es búsqueda (lista completa)', () => {
    assert.equal(filterComboboxOptions(opts, '1011 Caja', '1011 Caja', 100).length, 4)
    assert.equal(filterComboboxOptions(opts, '', '1011 Caja', 100).length, 4)
  })
  check('Combobox: respeta el máximo visible', () => {
    assert.deepEqual(filterComboboxOptions(opts, '', '', 2).map((o) => o.value), ['a', 'b'])
  })
  console.log(`shared-combobox: ${passed} passed`)
}
