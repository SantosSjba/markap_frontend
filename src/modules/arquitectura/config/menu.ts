import type { MenuItem } from '@shared/domain/menu.types'
/**
 * Menú lateral de Arquitectura (estático, versionado junto al router).
 * Para agregar o quitar una opción: editar este archivo y la ruta correspondiente.
 */
export const ARQUITECTURA_MENUS: MenuItem[] = [
  {
    id: 'arquitectura-dashboard',
    label: 'Dashboard',
    icon: 'layout-dashboard',
    path: '/arquitectura',
    order: 0,
  },
  {
    id: 'arquitectura-clientes',
    label: 'Clientes',
    icon: 'users',
    path: null,
    order: 1,
    children: [
      {
        id: 'arquitectura-clientes-listado-de-clientes',
        label: 'Listado de clientes',
        icon: null,
        path: '/arquitectura/clientes',
        order: 0,
      },
      {
        id: 'arquitectura-clientes-nuevo-cliente',
        label: 'Nuevo cliente',
        icon: null,
        path: '/arquitectura/clientes/nuevo',
        order: 1,
      },
    ],
  },
  {
    id: 'arquitectura-materiales',
    label: 'Catálogo y proveedores',
    icon: 'layers',
    path: null,
    order: 2,
    children: [
      {
        id: 'arquitectura-materiales-catalogo',
        label: 'Materiales y productos',
        icon: null,
        path: '/arquitectura/materiales/catalogo',
        order: 0,
      },
      {
        id: 'arquitectura-materiales-proveedores',
        label: 'Proveedores',
        icon: null,
        path: '/arquitectura/materiales/proveedores',
        order: 1,
      },
    ],
  },
  {
    id: 'arquitectura-equipo',
    label: 'Equipo',
    icon: 'hard-hat',
    path: '/arquitectura/equipo',
    order: 3,
  },
  {
    id: 'arquitectura-proyectos',
    label: 'Proyectos',
    icon: 'folder-kanban',
    path: null,
    order: 4,
    children: [
      {
        id: 'arquitectura-proyectos-listado-de-proyectos',
        label: 'Listado de proyectos',
        icon: null,
        path: '/arquitectura/proyectos',
        order: 0,
      },
      {
        id: 'arquitectura-proyectos-nuevo-proyecto',
        label: 'Nuevo proyecto',
        icon: null,
        path: '/arquitectura/proyectos/nuevo',
        order: 1,
      },
    ],
  },
  {
    id: 'arquitectura-cronograma',
    label: 'Cronograma',
    icon: 'calendar',
    path: '/arquitectura/cronograma',
    order: 5,
  },
  {
    id: 'arquitectura-documentos',
    label: 'Documentos',
    icon: 'files',
    path: '/arquitectura/documentos',
    order: 6,
  },
  {
    id: 'arquitectura-reportes',
    label: 'Reportes',
    icon: 'bar-chart',
    path: '/arquitectura/reportes',
    order: 7,
  },
  {
    id: 'arquitectura-configuracion',
    label: 'Configuración',
    icon: 'settings',
    path: '/arquitectura/configuracion',
    order: 8,
  },
]
