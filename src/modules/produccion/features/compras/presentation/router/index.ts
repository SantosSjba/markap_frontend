import type { RouteRecordRaw } from 'vue-router'
export const produccionComprasRoutes: RouteRecordRaw[] = [
  {
    path: 'proveedores',
    name: 'produccion-compras-proveedores',
    component: () => import('../views/ProduccionProveedoresView.vue'),
    meta: { title: 'Proveedores' },
  },
  {
    path: 'proveedores/:id',
    name: 'produccion-compras-proveedor-detalle',
    component: () => import('../views/ProduccionProveedorDetalleView.vue'),
    meta: { title: 'Detalle proveedor' },
  },
  {
    path: 'ordenes',
    name: 'produccion-compras-ordenes-compra',
    component: () => import('../views/ProduccionOrdenesCompraView.vue'),
    meta: { title: 'Órdenes de compra' },
  },
  // Ruta antigua: la cabecera de la OC se crea en un modal de la lista
  { path: 'ordenes/nueva', redirect: '/produccion/compras/ordenes?new=1' },
  {
    path: 'ordenes/:id',
    name: 'produccion-compras-orden-detalle',
    component: () => import('../views/ProduccionOrdenCompraDetalleView.vue'),
    meta: { title: 'Detalle orden de compra' },
  },
]
