import assert from 'node:assert/strict'

/** Arquitectura es independiente de Interiorismo: sin imports, URLs ni constantes compartidas. */
export async function run() {
  const files = import.meta.glob('../src/modules/arquitectura/**/*.{ts,vue}', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>
  const entries = Object.entries(files)
  assert.ok(entries.length > 0, 'Debe encontrar archivos del módulo Arquitectura')
  // Cualquier mención (import, URL, slug, constante o clase Interior*) delata un acoplamiento.
  const forbidden = [/interiorismo/i, /\bInterior[A-Z]/, /\binterior[-_]/]
  for (const [file, content] of entries) {
    for (const pattern of forbidden) {
      assert.ok(!pattern.test(content), `${file} no debe coincidir con ${pattern}`)
    }
  }
  console.log(`PASS ${entries.length} archivos de Arquitectura sin dependencias de Interiorismo`)
}
