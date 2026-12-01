import type { MenuItem } from '@shared/domain/menu.types'
/**
 * Menú lateral de Produccion (estático, versionado junto al router).
 * Para agregar o quitar una opción: editar este archivo y la ruta correspondiente.
 */
export const PRODUCCION_MENUS: MenuItem[] = [
  {
    id: 'produccion-dashboard',
    label: 'Dashboard',
    icon: 'layout-dashboard',
    path: '/produccion',
    order: 0
  },
  {
    id: 'produccion-clientes',
    label: 'Clientes',
    icon: 'users',
    path: null,
    order: 1,
    children: [
      {
        id: 'produccion-clientes-listado',
        label: 'Listado',
        icon: null,
        path: '/produccion/clientes',
        order: 0
      },
      {
        id: 'produccion-clientes-nuevo',
        label: 'Nuevo',
        icon: null,
        path: '/produccion/clientes/nuevo',
        order: 1
      }
    ]
  },
  {
    id: 'produccion-ventas',
    label: 'Ventas',
    icon: 'receipt',
    path: null,
    order: 2,
    children: [
      {
        id: 'produccion-ventas-cotizaciones',
        label: 'Cotizaciones',
        icon: null,
        path: '/produccion/ventas/cotizaciones',
        order: 0
      },
      {
        id: 'produccion-ventas-pedidos',
        label: 'Pedidos',
        icon: null,
        path: '/produccion/ventas/pedidos',
        order: 1
      },
      {
        id: 'produccion-ventas-entregas',
        label: 'Entregas',
        icon: null,
        path: '/produccion/ventas/entregas',
        order: 2
      }
    ]
  },
  {
    id: 'produccion-taller',
    label: 'Taller',
    icon: 'kanban',
    path: null,
    order: 3,
    children: [
      {
        id: 'produccion-taller-ordenes',
        label: 'Órdenes de trabajo',
        icon: null,
        path: '/produccion/taller/ordenes',
        order: 0
      },
      {
        id: 'produccion-taller-nueva-ot-de-stock',
        label: 'Nueva OT de stock',
        icon: null,
        path: '/produccion/taller/ordenes?new=1',
        order: 1
      }
    ]
  },
  {
    id: 'produccion-catalogo',
    label: 'Catálogo y costeo',
    icon: 'boxes',
    path: null,
    order: 4,
    children: [
      {
        id: 'produccion-catalogo-muebles',
        label: 'Muebles',
        icon: null,
        path: '/produccion/catalogo',
        order: 0
      },
      {
        id: 'produccion-catalogo-mano-de-obra',
        label: 'Mano de obra',
        icon: null,
        path: '/produccion/costos/mano-obra',
        order: 1
      },
      {
        id: 'produccion-catalogo-gastos',
        label: 'Gastos',
        icon: null,
        path: '/produccion/costos/gastos',
        order: 2
      }
    ]
  },
  {
    id: 'produccion-almacen',
    label: 'Almacén',
    icon: 'warehouse',
    path: null,
    order: 5,
    children: [
      {
        id: 'produccion-almacen-materiales',
        label: 'Materiales',
        icon: null,
        path: '/produccion/almacen/materiales',
        order: 0
      },
      {
        id: 'produccion-almacen-movimientos',
        label: 'Movimientos',
        icon: null,
        path: '/produccion/almacen/movimientos',
        order: 1
      }
    ]
  },
  {
    id: 'produccion-compras',
    label: 'Compras',
    icon: 'shopping-cart',
    path: null,
    order: 6,
    children: [
      {
        id: 'produccion-compras-proveedores',
        label: 'Proveedores',
        icon: null,
        path: '/produccion/compras/proveedores',
        order: 0
      },
      {
        id: 'produccion-compras-ordenes-de-compra',
        label: 'Órdenes de compra',
        icon: null,
        path: '/produccion/compras/ordenes',
        order: 1
      }
    ]
  },
  {
    id: 'produccion-calendario',
    label: 'Calendario',
    icon: 'calendar',
    path: '/produccion/calendario',
    order: 7
  },
  {
    id: 'produccion-documentos',
    label: 'Documentos',
    icon: 'file-text',
    path: '/produccion/documentos',
    order: 8
  },
  {
    id: 'produccion-reportes',
    label: 'Reportes',
    icon: 'bar-chart',
    path: '/produccion/reportes',
    order: 9
  },
  {
    id: 'produccion-configuracion',
    label: 'Configuración',
    icon: 'settings',
    path: '/produccion/configuracion',
    order: 10
  }
]
