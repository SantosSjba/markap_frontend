import type { RouteRecordRaw } from 'vue-router'
/**
 * Rutas bajo `/arquitectura/equipo` (SectionLayout).
 */
export const arquitecturaEquipoRoutes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'arquitectura-equipo',
    component: () => import('../views/ArquitecturaEquipoView.vue'),
    meta: { title: 'Equipo' },
  },
  {
    path: 'nuevo',
    name: 'arquitectura-equipo-nuevo',
    component: () => import('../views/ArquitecturaNuevoIntegranteView.vue'),
    meta: { title: 'Nuevo integrante' },
  },
  {
    path: ':id/editar',
    name: 'arquitectura-equipo-editar',
    component: () => import('../views/ArquitecturaEditarIntegranteView.vue'),
    meta: { title: 'Editar integrante' },
  },
]
