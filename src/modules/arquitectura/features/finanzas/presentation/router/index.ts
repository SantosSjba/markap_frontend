import type { RouteRecordRaw } from 'vue-router'
export const arquitecturaFinanzasRoutes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'arquitectura-finanzas',
    component: () => import('../views/ArquitecturaFinanzasHubView.vue'),
    meta: { title: 'Finanzas del proyecto' },
  },
  {
    path: ':projectId',
    name: 'arquitectura-finanzas-tablero',
    component: () => import('../views/ArquitecturaFinanzasTableroView.vue'),
    meta: { title: 'Panel financiero' },
  },
]
