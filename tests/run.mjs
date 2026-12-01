import { createServer, loadConfigFromFile } from 'vite'
import vue from '@vitejs/plugin-vue'
const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' })
const server = await createServer({ configFile: false, plugins: [vue()], optimizeDeps: { noDiscovery: true, include: [] }, resolve: loaded.config.resolve, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
try {
  for (const file of ['/tests/application-access.test.ts', '/tests/synchronization.test.ts', '/tests/error-messages.test.ts', '/tests/property-code.test.ts', '/tests/money.test.ts', '/tests/shared-combobox.test.ts', '/tests/project-code.test.ts', '/tests/budget-sheet.test.ts', '/tests/budget-catalog.test.ts', '/tests/calendar-grid.test.ts', '/tests/arquitectura-budget-sheet.test.ts', '/tests/arquitectura-budget-catalog.test.ts', '/tests/arquitectura-project-code.test.ts', '/tests/arquitectura-documents.test.ts', '/tests/arquitectura-independence.test.ts', '/tests/produccion-pricing.test.ts', '/tests/produccion-quotation-rules.test.ts', '/tests/produccion-orders-rules.test.ts', '/tests/produccion-work-order-rules.test.ts', '/tests/produccion-calendar-documents.test.ts', '/tests/produccion-dates.test.ts', '/tests/contabilidad-documents.test.ts', '/tests/contabilidad-qa-fixes.test.ts', '/tests/contabilidad-journal.test.ts', '/tests/contabilidad-rules.test.ts','/tests/contabilidad-reportes-inventario.test.ts', '/tests/contabilidad-tributos-sunat.test.ts', '/tests/contabilidad-cpe-proveedor.test.ts', '/tests/architecture.test.ts', '/tests/routes.test.ts']) {
    const { run } = await server.ssrLoadModule(file)
    await run()
  }
} finally {
  await server.close()
}
