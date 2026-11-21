import assert from 'node:assert/strict'
import {
  buildArquitecturaProjectCode,
  suggestClientSurname,
} from '@modules/arquitectura/features/proyectos/domain/project-code'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Código de proyecto: operación + año + tipo + distrito + apellido', () => {
    assert.equal(
      buildArquitecturaProjectCode({ year: 2026, typeCode: 'RESIDENTIAL', district: 'Cayma', clientSurname: 'Torres' }),
      'PROYECTO-2026-RESIDENCIAL-CAYMA-TORRES',
    )
  })
  check('Partes normalizadas: mayúsculas, sin separador ni espacios dobles', () => {
    assert.equal(
      buildArquitecturaProjectCode({ year: 2026, typeCode: 'MIXED_USE', district: ' San-Isidro ', clientSurname: 'pérez' }),
      'PROYECTO-2026-MIXTO-SAN ISIDRO-PÉREZ',
    )
  })
  check('Partes vacías se omiten mientras se llena el formulario', () => {
    assert.equal(buildArquitecturaProjectCode({ year: 2026 }), 'PROYECTO-2026')
    assert.equal(buildArquitecturaProjectCode({ year: 2026, clientSurname: 'Vega' }), 'PROYECTO-2026-VEGA')
  })
  check('Abreviatura por tipo de proyecto', () => {
    const abbreviations = { RESIDENTIAL: 'RESIDENCIAL', COMMERCIAL: 'COMERCIAL', INSTITUTIONAL: 'INSTITUCIONAL', MIXED_USE: 'MIXTO', URBAN: 'URBANO' }
    for (const [typeCode, abbreviation] of Object.entries(abbreviations)) {
      assert.equal(buildArquitecturaProjectCode({ year: 2026, typeCode }), `PROYECTO-2026-${abbreviation}`)
    }
    assert.equal(buildArquitecturaProjectCode({ year: 2026, typeCode: 'DESCONOCIDO' }), 'PROYECTO-2026')
  })
  check('Apellido del cliente: paterno en personas, primera palabra en empresas', () => {
    assert.equal(suggestClientSurname('Ana María Torres Vega'), 'Torres')
    assert.equal(suggestClientSurname('Constructora Andina SAC', '20123456789'), 'Constructora')
    assert.equal(suggestClientSurname('Prize'), 'Prize')
  })

  console.log(`Código de proyecto: ${passed} pruebas OK`)
}
