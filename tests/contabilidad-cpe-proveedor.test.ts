import assert from 'node:assert/strict'
import {
  cpeEmissionMode,
  cpeProviderCapabilities,
  requiresNewProviderToken,
  validateProviderEnvironment,
  validateProviderUrl,
} from '@modules/contabilidad/features/facturacion-electronica/domain/cpe.rules'
import {
  canRefreshCpeStatus,
  cpeLogLinks,
  cpeLogStatusGroup,
} from '@modules/contabilidad/features/cpe-log/domain/cpe-log.rules'

export async function run() {
  let passed = 0
  const check = (name: string, fn: () => void) => {
    fn()
    passed++
    console.log(`PASS ${name}`)
  }

  check('CPE: modo simulado / real en pruebas / real en producción', () => {
    assert.equal(cpeEmissionMode({ providerCode: 'MOCK', useSandbox: true }), 'SIMULATED')
    assert.equal(cpeEmissionMode({ providerCode: 'NUBEFACT', useSandbox: true }), 'REAL_TEST')
    assert.equal(cpeEmissionMode({ providerCode: 'NUBEFACT', useSandbox: false }), 'REAL_PRODUCTION')
    assert.match(validateProviderEnvironment('MOCK', false), /producción/)
    assert.equal(validateProviderEnvironment('NUBEFACT', false), '')
  })

  check('CPE: capacidades del proveedor (por defecto, las del simulador)', () => {
    const providers = [
      {
        code: 'NUBEFACT',
        capabilities: { requiresCredentials: true, usesDailySummary: false, voidsBoletas: true, supportsStatusQuery: true },
      },
    ]
    assert.equal(cpeProviderCapabilities(providers, 'NUBEFACT').usesDailySummary, false)
    assert.equal(cpeProviderCapabilities(providers, 'NUBEFACT').voidsBoletas, true)
    assert.equal(cpeProviderCapabilities(undefined, 'MOCK').usesDailySummary, true)
    assert.equal(cpeProviderCapabilities(providers, 'MOCK').requiresCredentials, false)
  })

  check('CPE: RUTA https y TOKEN por ambiente', () => {
    assert.equal(validateProviderUrl('https://api.nubefact.com/api/v1/abc'), '')
    assert.match(validateProviderUrl(''), /RUTA/)
    assert.match(validateProviderUrl('http://api.nubefact.com/x'), /https/)
    assert.match(validateProviderUrl('https://api nubefact'), /espacios/)
    const saved = { providerCode: 'NUBEFACT', useSandbox: true, hasApiToken: true, secretReentryRequired: false }
    assert.equal(requiresNewProviderToken(saved, { providerCode: 'NUBEFACT', useSandbox: true }), false)
    assert.equal(requiresNewProviderToken(saved, { providerCode: 'NUBEFACT', useSandbox: false }), true)
    assert.equal(requiresNewProviderToken({ ...saved, secretReentryRequired: true }, { providerCode: 'NUBEFACT', useSandbox: true }), true)
    assert.equal(requiresNewProviderToken({ ...saved, providerCode: 'MOCK' }, { providerCode: 'NUBEFACT', useSandbox: true }), true)
    assert.equal(requiresNewProviderToken(null, { providerCode: 'MOCK', useSandbox: true }), false)
  })

  check('Registro CPE: estados reales, «Consultar estado» y enlaces', () => {
    const base = {
      sunatStatus: 'SENT',
      isSimulated: false,
      documentKind: 'FACTURA',
      providerCode: 'NUBEFACT',
      sourceType: 'SALES_INVOICE',
    }
    assert.equal(canRefreshCpeStatus(base), true)
    assert.equal(canRefreshCpeStatus({ ...base, sunatStatus: 'ACCEPTED' }), false)
    assert.equal(canRefreshCpeStatus({ ...base, providerCode: 'MOCK' }), false)
    assert.equal(canRefreshCpeStatus({ ...base, isSimulated: true, sunatStatus: 'SIMULATED' }), false)
    assert.equal(canRefreshCpeStatus({ ...base, documentKind: 'COMUNICACION_BAJA' }), true)
    assert.equal(canRefreshCpeStatus({ ...base, providerCode: null }), false)
    assert.equal(cpeLogStatusGroup({ sunatStatus: 'OBSERVED', isSimulated: false }), 'ACCEPTED')
    assert.equal(cpeLogStatusGroup({ sunatStatus: 'SENT', isSimulated: false }), 'PENDING')
    assert.deepEqual(
      cpeLogLinks({ pdfUrl: 'https://x/a.pdf', xmlUrl: null, cdrUrl: 'javascript:alert(1)' }).map((l) => l.label),
      ['PDF'],
    )
  })

  console.log(`PASS ${passed} reglas de proveedor CPE`)
}
