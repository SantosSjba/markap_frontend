import type { RouteRecordRaw } from 'vue-router'
export const produccionTallerRoutes: RouteRecordRaw[] = [
  {
    path: 'ordenes',
    name: 'produccion-ordenes-trabajo',
    component: () => import('../views/ProduccionOrdenesTrabajoView.vue'),
    meta: { title: 'Órdenes de trabajo' },
  },
  // La nueva OT de stock se crea en un modal del listado
  { path: 'ordenes/nueva', redirect: '/produccion/taller/ordenes?new=1' },
  {
    path: 'ordenes/:id',
    name: 'produccion-ot-detalle',
    component: () => import('../views/ProduccionOrdenTrabajoDetalleView.vue'),
    meta: { title: 'Detalle OT' },
  },
]
