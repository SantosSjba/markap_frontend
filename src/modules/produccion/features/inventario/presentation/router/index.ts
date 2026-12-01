import type { RouteRecordRaw } from 'vue-router'
export const produccionInventarioRoutes: RouteRecordRaw[] = [
  {
    path: 'materiales',
    name: 'produccion-almacen-materiales',
    component: () => import('../views/ProduccionMaterialesView.vue'),
    meta: { title: 'Materiales' },
  },
  {
    path: 'movimientos',
    name: 'produccion-almacen-movimientos',
    component: () => import('../views/ProduccionMovimientosView.vue'),
    meta: { title: 'Movimientos' },
  },
]
