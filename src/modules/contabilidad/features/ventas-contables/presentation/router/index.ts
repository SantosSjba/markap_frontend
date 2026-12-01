import type { RouteRecordRaw } from 'vue-router'
import { SALES_DOCUMENT_TYPE } from '../../domain/sales.types'
export const contabilidadVentasContablesRoutes: RouteRecordRaw[] = [
  {
    path: '',
    redirect: { name: 'contabilidad-ventas-facturas' },
  },
  {
    path: 'facturas',
    name: 'contabilidad-ventas-facturas',
    component: () => import('../views/ContabilidadVentasComprobantesView.vue'),
    meta: { title: 'Facturas de venta', documentType: SALES_DOCUMENT_TYPE.FACTURA },
  },
  {
    path: 'facturas/nueva',
    name: 'contabilidad-ventas-factura-nueva',
    component: () => import('../views/ContabilidadVentaNuevaView.vue'),
    meta: { title: 'Nueva factura de venta', documentType: SALES_DOCUMENT_TYPE.FACTURA },
  },
  {
    path: 'boletas',
    name: 'contabilidad-ventas-boletas',
    component: () => import('../views/ContabilidadVentasComprobantesView.vue'),
    meta: { title: 'Boletas de venta', documentType: SALES_DOCUMENT_TYPE.BOLETA },
  },
  {
    path: 'boletas/nueva',
    name: 'contabilidad-ventas-boleta-nueva',
    component: () => import('../views/ContabilidadVentaNuevaView.vue'),
    meta: { title: 'Nueva boleta de venta', documentType: SALES_DOCUMENT_TYPE.BOLETA },
  },
  {
    path: 'comprobantes/:id',
    name: 'contabilidad-ventas-comprobante-detalle',
    component: () => import('../views/ContabilidadVentaDetalleView.vue'),
    // Resalta «Boletas» o «Facturas» en el menú lateral (`?tipo=BOLETA` desde el listado de boletas)
    meta: {
      title: 'Comprobante de venta',
      menuPath: '/contabilidad/ventas/facturas',
      menuPathByQuery: { key: 'tipo', paths: { [SALES_DOCUMENT_TYPE.BOLETA]: '/contabilidad/ventas/boletas' } },
    },
  },
  {
    path: 'notas-credito',
    name: 'contabilidad-ventas-notas-credito',
    component: () => import('../views/ContabilidadVentasNotasView.vue'),
    meta: { title: 'Notas de crédito', noteKind: 'CREDIT' },
  },
  {
    path: 'notas-debito',
    name: 'contabilidad-ventas-notas-debito',
    component: () => import('../views/ContabilidadVentasNotasView.vue'),
    meta: { title: 'Notas de débito', noteKind: 'DEBIT' },
  },
  {
    path: 'clientes',
    name: 'contabilidad-ventas-clientes',
    component: () => import('../views/ContabilidadVentasClientesView.vue'),
    meta: { title: 'Clientes' },
  },
  {
    path: 'cobros',
    name: 'contabilidad-ventas-cobros',
    component: () => import('../views/ContabilidadVentasCobrosView.vue'),
    meta: { title: 'Cobros' },
  },
  {
    path: 'nueva-factura',
    redirect: '/contabilidad/ventas/facturas/nueva',
  },
]
