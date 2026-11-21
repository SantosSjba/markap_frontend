import type { RouteRecordRaw } from 'vue-router'

/**
 * Antes había una pantalla por tipo: ahora es la vista única filtrada por `?type=`.
 * Los segmentos viejos (guardados en favoritos) redirigen al filtro equivalente.
 */
const DOCUMENT_TYPE_SEGMENTS = [
  { segment: 'contratos', docType: 'CONTRATO' },
  { segment: 'planos', docType: 'PLANO' },
  { segment: 'renders', docType: 'RENDER' },
  { segment: 'memoria-descriptiva', docType: 'MEMORIA_DESCRIPTIVA' },
  { segment: 'facturas', docType: 'FACTURA' },
  { segment: 'actas', docType: 'ACTA' },
] as const

export const arquitecturaDocumentosRoutes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'arquitectura-documentos',
    component: () => import('../views/ArquitecturaDocumentosView.vue'),
    meta: { title: 'Documentos' },
  },
  ...DOCUMENT_TYPE_SEGMENTS.map((item) => ({
    path: item.segment,
    name: `arquitectura-documentos-${item.segment}`,
    redirect: { name: 'arquitectura-documentos', query: { type: item.docType } },
  })),
]
