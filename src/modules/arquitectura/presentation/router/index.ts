import type { RouteRecordRaw } from 'vue-router'
import ArquitecturaLayout from '../views/ArquitecturaLayout.vue'
import SectionLayout from '@app/layouts/SectionLayout.vue'
import { ARQUITECTURA_BASE_PATH } from '../../config/routes.constants'
import { arquitecturaClientesRoutes } from '../../features/clientes/presentation/router/index'
import { arquitecturaEquipoRoutes } from '../../features/equipo/presentation/router/index'
import { arquitecturaProyectosRoutes } from '../../features/proyectos/presentation/router/index'
import {
  arquitecturaMaterialesCatalogoRoutes,
  arquitecturaMaterialesProveedoresRoutes,
} from '../../features/materiales/presentation/router/index'
import { arquitecturaDocumentosRoutes } from '../../features/documentos/presentation/router/index'
import { arquitecturaReportesRoutes } from '../../features/reportes/presentation/router/index'
import { arquitecturaConfiguracionRoutes } from '../../features/configuracion/presentation/router/index'
export const arquitecturaRoutes: RouteRecordRaw[] = [
  {
    path: ARQUITECTURA_BASE_PATH,
    component: ArquitecturaLayout,
    meta: { applicationSlug: 'arquitectura', requiresAuth: true },
    children: [
      {
        path: '',
        name: 'arquitectura-home',
        component: () => import('../views/ArquitecturaHomeView.vue'),
        meta: { title: 'Arquitectura' },
      },
      {
        path: 'perfil',
        name: 'arquitectura-perfil',
        component: () => import('../views/ArquitecturaPerfilView.vue'),
        meta: { title: 'Mi Perfil' },
      },
      {
        path: 'proyectos',
        component: SectionLayout,
        meta: { title: 'Proyectos' },
        children: arquitecturaProyectosRoutes,
      },
      {
        path: 'clientes',
        component: SectionLayout,
        meta: { title: 'Clientes' },
        children: arquitecturaClientesRoutes,
      },
      {
        path: 'equipo',
        component: SectionLayout,
        meta: { title: 'Equipo' },
        children: arquitecturaEquipoRoutes,
      },
      {
        path: 'presupuestos',
        redirect: { path: `${ARQUITECTURA_BASE_PATH}/proyectos`, query: { status: 'QUOTE' } },
      },
      {
        path: 'presupuestos/nuevo',
        redirect: { path: `${ARQUITECTURA_BASE_PATH}/proyectos`, query: { status: 'QUOTE' } },
      },
      {
        path: 'presupuestos/:projectId',
        redirect: (to) => ({
          path: `${ARQUITECTURA_BASE_PATH}/proyectos/${String(to.params.projectId)}`,
          query: { tab: 'presupuesto' },
        }),
      },
      {
        path: 'materiales',
        component: SectionLayout,
        meta: { title: 'Materiales' },
        children: [
          {
            path: '',
            redirect: { name: 'arquitectura-materiales-catalogo' },
          },
          {
            path: 'catalogo',
            component: SectionLayout,
            meta: { title: 'Catálogo' },
            children: arquitecturaMaterialesCatalogoRoutes,
          },
          {
            path: 'proveedores',
            component: SectionLayout,
            meta: { title: 'Proveedores' },
            children: arquitecturaMaterialesProveedoresRoutes,
          },
        ],
      },
      {
        path: 'ejecucion',
        redirect: { path: `${ARQUITECTURA_BASE_PATH}/proyectos`, query: { status: 'IN_PROGRESS' } },
      },
      {
        path: 'ejecucion/:projectId',
        redirect: (to) => ({
          path: `${ARQUITECTURA_BASE_PATH}/proyectos/${String(to.params.projectId)}`,
          query: { tab: 'ejecucion' },
        }),
      },
      {
        path: 'finanzas',
        redirect: `${ARQUITECTURA_BASE_PATH}/proyectos`,
      },
      {
        path: 'finanzas/:projectId',
        redirect: (to) => ({
          path: `${ARQUITECTURA_BASE_PATH}/proyectos/${String(to.params.projectId)}`,
          query: { tab: 'liquidacion' },
        }),
      },
      {
        path: 'cronograma',
        name: 'arquitectura-cronograma',
        component: () =>
          import('../../features/cronograma/presentation/views/ArquitecturaCronogramaView.vue'),
        meta: { title: 'Cronograma' },
      },
      {
        path: 'calendario',
        redirect: { name: 'arquitectura-cronograma' },
      },
      {
        path: 'reportes',
        component: SectionLayout,
        meta: { title: 'Reportes' },
        children: arquitecturaReportesRoutes,
      },
      {
        path: 'documentos',
        component: SectionLayout,
        meta: { title: 'Documentos' },
        children: arquitecturaDocumentosRoutes,
      },
      {
        path: 'configuracion',
        component: SectionLayout,
        meta: { title: 'Configuración' },
        children: arquitecturaConfiguracionRoutes,
      },
    ],
  },
]
