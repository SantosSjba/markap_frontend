import type { RouteRecordRaw } from 'vue-router'
export const arquitecturaProyectosRoutes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'arquitectura-proyectos',
    component: () => import('../views/ArquitecturaProyectosListView.vue'),
    meta: { title: 'Listado de proyectos' },
  },
  {
    path: 'nuevo',
    name: 'arquitectura-proyectos-nuevo',
    component: () => import('../views/ArquitecturaProyectoNuevoView.vue'),
    meta: { title: 'Nuevo proyecto' },
  },
  {
    // Antes era un ítem del menú; ahora es el listado filtrado por etapa
    path: 'en-ejecucion',
    name: 'arquitectura-proyectos-en-ejecucion',
    redirect: { name: 'arquitectura-proyectos', query: { status: 'IN_PROGRESS' } },
  },
  {
    path: ':id/editar',
    name: 'arquitectura-proyectos-editar',
    component: () => import('../views/ArquitecturaProyectoEditarView.vue'),
    meta: { title: 'Editar proyecto' },
  },
  {
    path: ':id',
    name: 'arquitectura-proyectos-detalle',
    component: () => import('../views/ArquitecturaProyectoDetalleView.vue'),
    meta: { title: 'Proyecto' },
  },
]
