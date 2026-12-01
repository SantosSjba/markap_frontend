import type { RouteRecordRaw } from 'vue-router'
export const contabilidadComprasRoutes: RouteRecordRaw[] = [
  {
    path: '',
    redirect: { name: 'contabilidad-compras-facturas' },
  },
  {
    path: 'facturas',
    name: 'contabilidad-compras-facturas',
    component: () => import('../views/ContabilidadComprasFacturasView.vue'),
    meta: { title: 'Facturas de compra' },
  },
  {
    path: 'facturas/nueva',
    name: 'contabilidad-compras-comprobante-nuevo',
    component: () => import('../views/ContabilidadCompraNuevaView.vue'),
    meta: { title: 'Registrar compra' },
  },
  {
    path: 'comprobantes/:id',
    name: 'contabilidad-compras-comprobante-detalle',
    component: () => import('../views/ContabilidadCompraDetalleView.vue'),
    // Resalta «Facturas de compra» en el menú lateral
    meta: { title: 'Comprobante de compra', menuPath: '/contabilidad/compras/facturas' },
  },
  {
    path: 'notas-credito',
    name: 'contabilidad-compras-notas-credito',
    component: () => import('../views/ContabilidadComprasNotasView.vue'),
    meta: { title: 'Notas de crédito', noteKind: 'CREDIT' },
  },
  {
    path: 'notas-debito',
    name: 'contabilidad-compras-notas-debito',
    component: () => import('../views/ContabilidadComprasNotasView.vue'),
    meta: { title: 'Notas de débito', noteKind: 'DEBIT' },
  },
  {
    path: 'proveedores',
    name: 'contabilidad-compras-proveedores',
    component: () => import('../views/ContabilidadComprasProveedoresView.vue'),
    meta: { title: 'Proveedores' },
  },
  {
    path: 'pagos',
    name: 'contabilidad-compras-pagos',
    component: () => import('../views/ContabilidadComprasPagosView.vue'),
    meta: { title: 'Pagos' },
  },
  {
    path: 'registrar',
    redirect: '/contabilidad/compras/facturas/nueva',
  },
]
