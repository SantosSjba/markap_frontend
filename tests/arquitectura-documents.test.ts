import assert from 'node:assert/strict'
import { arquitecturaDocumentosRoutes } from '@modules/arquitectura/features/documentos/presentation/router'
import {
  ARQUITECTURA_DOCUMENT_NAV,
  DOCUMENT_TYPE_LABELS,
  isArquitecturaDocumentType,
} from '@modules/arquitectura/features/documentos/presentation/documentNav'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    console.log(`PASS ${name}`)
    passed++
  }

  check('Tipos de documento de Arquitectura con sus etiquetas', () => {
    assert.deepEqual(
      ARQUITECTURA_DOCUMENT_NAV.map((n) => n.docType),
      ['CONTRATO', 'PLANO', 'RENDER', 'MEMORIA_DESCRIPTIVA', 'FACTURA', 'ACTA'],
    )
    assert.equal(DOCUMENT_TYPE_LABELS.RENDER, 'Render')
    assert.equal(DOCUMENT_TYPE_LABELS.MEMORIA_DESCRIPTIVA, 'Memoria descriptiva')
  })
  check('Todo redirect de documentos lleva un ?type= que la vista acepta', () => {
    const redirects = arquitecturaDocumentosRoutes.filter((r) => r.redirect)
    assert.ok(redirects.length >= 6)
    for (const route of redirects) {
      const redirect = route.redirect as { query?: { type?: string } }
      assert.ok(isArquitecturaDocumentType(redirect.query?.type), `Redirect '${String(route.path)}' con tipo no válido: ${redirect.query?.type}`)
    }
  })
  check('Tipos de Interiorismo ya no son válidos', () => {
    assert.equal(isArquitecturaDocumentType('RENDERIZADO'), false)
    assert.equal(isArquitecturaDocumentType('PDF'), false)
  })

  console.log(`Documentos de Arquitectura: ${passed} pruebas OK`)
}
