import type { RouteLocation, RouteLocationRaw, RouteRecordRaw } from 'vue-router'
import ProduccionLayout from '../views/ProduccionLayout.vue'
import SectionLayout from '@app/layouts/SectionLayout.vue'
import { PRODUCCION_BASE_PATH } from '../../config/routes.constants'
import { produccionClientesRoutes } from '../../features/clientes/presentation/router/index'
import { produccionCatalogoRoutes } from '../../features/catalogo/presentation/router/index'
import { produccionCostosRoutes } from '../../features/costos/presentation/router/index'
import { produccionInventarioRoutes } from '../../features/inventario/presentation/router/index'
import { produccionComprasRoutes } from '../../features/compras/presentation/router/index'
import { produccionTallerRoutes } from '../../features/taller/presentation/router/index'
import { produccionVentasRoutes } from '../../features/ventas/presentation/router/index'
import { produccionReportesRoutes } from '../../features/reportes/presentation/router/index'
import { produccionConfiguracionRoutes } from '../../features/configuracion/presentation/router/index'
const TALLER_ORDENES = '/produccion/taller/ordenes'

function tallerOrdenesRedirect(extra: Record<string, string>) {
  return (to: RouteLocation): RouteLocationRaw => ({
    path: TALLER_ORDENES,
    query: { ...to.query, ...extra },
  })
}

/** Etapas: `?etapa=x` (o `/etapas/x`) pasa a `?stage=x` sobre OT en proceso. */
function tallerEtapasRedirect(to: RouteLocation): RouteLocationRaw {
  const { etapa, ...rest } = to.query
  const raw = to.params.etapa ?? etapa
  const stage = Array.isArray(raw) ? raw[0] : raw
  return {
    path: TALLER_ORDENES,
    query: { ...rest, status: 'IN_PROGRESS', ...(stage ? { stage } : {}) },
  }
}

export const produccionRoutes: RouteRecordRaw[] = [
  {
    path: PRODUCCION_BASE_PATH,
    component: ProduccionLayout,
    meta: { applicationSlug: 'produccion', requiresAuth: true },
    children: [
      {
        path: '',
        name: 'produccion-home',
        component: () => import('../views/ProduccionHomeView.vue'),
        meta: { title: 'MOCZ · Muebles Orgánicos CZ' },
      },
      {
        path: 'perfil',
        name: 'produccion-perfil',
        component: () => import('../views/ProduccionPerfilView.vue'),
        meta: { title: 'Mi Perfil' },
      },
      // Clientes
      {
        path: 'clientes',
        component: SectionLayout,
        meta: { title: 'Clientes' },
        children: produccionClientesRoutes,
      },
      { path: 'ventas/clientes', redirect: '/produccion/clientes' },
      { path: 'ventas/clientes/nuevo', redirect: '/produccion/clientes/nuevo' },
      // Catálogo de muebles
      {
        path: 'catalogo',
        component: SectionLayout,
        meta: { title: 'Catálogo de muebles' },
        children: produccionCatalogoRoutes,
      },
      // Redirecciones rutas antiguas → catálogo
      { path: 'productos', redirect: '/produccion/catalogo' },
      { path: 'productos/nuevo', redirect: '/produccion/catalogo/nuevo' },
      // Ventas
      {
        path: 'ventas',
        component: SectionLayout,
        meta: { title: 'Ventas' },
        children: produccionVentasRoutes,
      },
      { path: 'ventas/cotizaciones/nuevo', redirect: '/produccion/ventas/cotizaciones/nueva' },
      // Taller
      {
        path: 'taller',
        component: SectionLayout,
        meta: { title: 'Taller' },
        children: produccionTallerRoutes,
      },
      // Redirecciones rutas antiguas → taller (listado único de OT con filtros por query)
      { path: 'ordenes-trabajo', redirect: '/produccion/taller/ordenes' },
      { path: 'ordenes-trabajo/nueva', redirect: '/produccion/taller/ordenes/nueva' },
      { path: 'ordenes-trabajo/nuevo', redirect: '/produccion/taller/ordenes/nueva' },
      { path: 'ordenes-trabajo/en-proceso', redirect: tallerOrdenesRedirect({ status: 'IN_PROGRESS' }) },
      { path: 'ordenes-trabajo/:id', redirect: (to) => ({ path: `/produccion/taller/ordenes/${to.params.id}`, query: to.query }) },
      { path: 'taller/ordenes/nuevo', redirect: '/produccion/taller/ordenes/nueva' },
      { path: 'taller/en-proceso', redirect: tallerOrdenesRedirect({ status: 'IN_PROGRESS' }) },
      { path: 'taller/terminados', redirect: tallerOrdenesRedirect({ status: 'COMPLETED' }) },
      { path: 'taller/etapas', redirect: tallerEtapasRedirect },
      { path: 'taller/etapas/:etapa', redirect: tallerEtapasRedirect },
      { path: 'produccion/en-proceso', redirect: tallerOrdenesRedirect({ status: 'IN_PROGRESS' }) },
      { path: 'produccion/terminados', redirect: tallerOrdenesRedirect({ status: 'COMPLETED' }) },
      { path: 'produccion/etapas', redirect: tallerEtapasRedirect },
      { path: 'etapas', redirect: tallerEtapasRedirect },
      { path: 'etapas/:etapa', redirect: tallerEtapasRedirect },
      // Almacén (antes Inventario)
      {
        path: 'almacen',
        component: SectionLayout,
        meta: { title: 'Almacén' },
        children: produccionInventarioRoutes,
      },
      { path: 'inventario', redirect: '/produccion/almacen/materiales' },
      { path: 'inventario/materiales', redirect: '/produccion/almacen/materiales' },
      { path: 'inventario/stock', redirect: '/produccion/almacen/materiales' },
      { path: 'inventario/insumos', redirect: '/produccion/almacen/materiales' },
      { path: 'inventario/movimientos', redirect: '/produccion/almacen/movimientos' },
      // Compras
      {
        path: 'compras',
        component: SectionLayout,
        meta: { title: 'Compras' },
        children: produccionComprasRoutes,
      },
      { path: 'compras/ordenes-compra', redirect: '/produccion/compras/ordenes' },
      { path: 'compras/ordenes-compra/nueva', redirect: '/produccion/compras/ordenes/nueva' },
      { path: 'compras/ordenes-compra/nuevo', redirect: '/produccion/compras/ordenes/nueva' },
      { path: 'compras/ordenes/nuevo', redirect: '/produccion/compras/ordenes/nueva' },
      { path: 'compras/ordenes-compra/:id', redirect: (to) => ({ path: `/produccion/compras/ordenes/${to.params.id}`, query: to.query }) },
      { path: 'proveedores', redirect: '/produccion/compras/proveedores' },
      { path: 'proveedores/nuevo', redirect: '/produccion/compras/proveedores' },
      { path: 'proveedores/ordenes-compra', redirect: '/produccion/compras/ordenes' },
      // Costos (mano de obra y gastos); el costeo se integra en la ficha del mueble
      {
        path: 'costos',
        component: SectionLayout,
        meta: { title: 'Costos' },
        children: produccionCostosRoutes,
      },
      {
        path: 'costos/costeo',
        redirect: (to) => {
          const raw = to.query.furnitureId ?? to.query.mueble
          const furnitureId = Array.isArray(raw) ? raw[0] : raw
          return furnitureId
            ? { path: `/produccion/catalogo/${furnitureId}`, query: { tab: 'costeo' } }
            : { path: '/produccion/catalogo' }
        },
      },
      // Calendario y Documentos
      {
        path: 'calendario',
        name: 'produccion-calendario',
        component: () => import('../../features/calendario/presentation/views/ProduccionCalendarioView.vue'),
        meta: { title: 'Calendario' },
      },
      {
        path: 'documentos',
        name: 'produccion-documentos',
        component: () => import('../../features/documentos/presentation/views/ProduccionDocumentosView.vue'),
        meta: { title: 'Documentos' },
      },
      {
        path: 'reportes',
        component: SectionLayout,
        meta: { title: 'Reportes' },
        children: produccionReportesRoutes,
      },
      {
        path: 'configuracion',
        component: SectionLayout,
        meta: { title: 'Configuración' },
        children: produccionConfiguracionRoutes,
      },
    ],
  },
]
