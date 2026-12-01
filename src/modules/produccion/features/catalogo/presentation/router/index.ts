import type { RouteLocation, RouteLocationRaw, RouteRecordRaw } from 'vue-router'
export const produccionCatalogoRoutes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'produccion-catalogo',
    component: () => import('../views/ProduccionCatalogoListView.vue'),
    meta: { title: 'Catálogo' },
  },
  {
    path: 'nuevo',
    name: 'produccion-catalogo-nuevo',
    component: () => import('../views/ProduccionCatalogoNuevoView.vue'),
    meta: { title: 'Nuevo mueble' },
  },
  // Ruta interina del costeo: ahora es la pestaña «Costeo» de la ficha del mueble
  {
    path: 'costeo',
    redirect: (to: RouteLocation): RouteLocationRaw => {
      const raw = to.query.mueble
      const furnitureId = Array.isArray(raw) ? raw[0] : raw
      return furnitureId
        ? { path: `/produccion/catalogo/${furnitureId}`, query: { tab: 'costeo' } }
        : { path: '/produccion/catalogo' }
    },
  },
  {
    path: ':id',
    name: 'produccion-catalogo-detalle',
    component: () => import('../views/ProduccionCatalogoDetalleView.vue'),
    meta: { title: 'Mueble' },
  },
]
