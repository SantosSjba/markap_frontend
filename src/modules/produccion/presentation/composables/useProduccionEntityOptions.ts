import { useQuery } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { PRODUCCION_APP_SLUG } from '../../config/app.constants'
import { produccionSalesRepositoryKey } from '../../features/ventas/application/ports/sales.port'
import { produccionWorkOrdersRepositoryKey } from '../../features/taller/application/ports/work-orders.port'
import { produccionCatalogRepositoryKey } from '../../features/catalogo/application/ports/catalog.port'
import { produccionPurchasesRepositoryKey } from '../../features/compras/application/ports/purchases.port'
import { produccionClientsRepositoryKey } from '../../features/clientes/application/ports/clients.port'
import { produccionClientKeys } from '../../features/clientes/presentation/composables/useClients'
import { produccionCatalogKeys } from '../../features/catalogo/presentation/composables/useProduccionCatalog'

export type ProduccionEntityKind = 'order' | 'workOrder' | 'quotation' | 'furniture' | 'supplier' | 'client'

export const ENTITY_KIND_LABELS: Record<ProduccionEntityKind, string> = {
  order: 'Pedido',
  workOrder: 'Orden de trabajo',
  quotation: 'Cotización',
  furniture: 'Mueble',
  supplier: 'Proveedor',
  client: 'Cliente',
}

export interface EntityOption {
  value: string
  label: string
}

const LIMIT = 100

/**
 * Opciones (hasta 100) del tipo de entidad indicado, para selectores de vínculo. No consulta
 * nada si `kind` está vacío. `clientId` acota pedidos y cotizaciones al cliente.
 */
export function useProduccionEntityOptions(
  kind: Ref<ProduccionEntityKind | ''>,
  clientId?: Ref<string | undefined>,
  enabled: Ref<boolean> | boolean = true,
) {
  const sales = useService(produccionSalesRepositoryKey)
  const workOrders = useService(produccionWorkOrdersRepositoryKey)
  const catalog = useService(produccionCatalogRepositoryKey)
  const purchases = useService(produccionPurchasesRepositoryKey)
  const clients = useService(produccionClientsRepositoryKey)

  const query = useQuery({
    queryKey: computed(
      () => ['produccion-entity-options', PRODUCCION_APP_SLUG, kind.value, clientId?.value ?? ''] as const,
    ),
    enabled: computed(() => !!kind.value && unref(enabled)),
    staleTime: 30_000,
    queryFn: async (): Promise<EntityOption[]> => {
      const cid = clientId?.value || undefined
      switch (kind.value) {
        case 'order': {
          const r = await sales.listOrders({ page: 1, limit: LIMIT, clientId: cid })
          return r.data.map((o) => ({ value: o.id, label: `${o.code} · ${o.clientName}` }))
        }
        case 'quotation': {
          const r = await sales.listQuotations({ page: 1, limit: LIMIT, clientId: cid })
          return r.data.map((q) => ({ value: q.id, label: `${q.code} · ${q.clientName}` }))
        }
        case 'workOrder': {
          const r = await workOrders.list({ page: 1, limit: LIMIT })
          return r.data.map((w) => ({
            value: w.id,
            label: w.clientName ? `${w.code} · ${w.clientName}` : w.code,
          }))
        }
        case 'furniture': {
          const r = await catalog.getList({ page: 1, limit: LIMIT, includeCustom: true })
          return r.data.map((f) => ({ value: f.id, label: `${f.code} · ${f.name}` }))
        }
        case 'supplier': {
          const r = await purchases.listSuppliers({ page: 1, limit: LIMIT })
          return r.data.map((s) => ({ value: s.id, label: s.companyName }))
        }
        case 'client': {
          const r = await clients.getList({ page: 1, limit: LIMIT, applicationSlug: PRODUCCION_APP_SLUG })
          return r.data.map((c) => ({ value: c.id, label: c.fullName }))
        }
        default:
          return []
      }
    },
  })

  const options = computed<EntityOption[]>(() => (kind.value ? (query.data.value ?? []) : []))
  return { options, isLoading: query.isLoading }
}

/**
 * Todos los clientes activos de Producción (página por página): una sola consulta compartida por
 * los formularios de cotización y pedido y el filtro del listado de cotizaciones.
 */
export function useProduccionActiveClients() {
  const clients = useService(produccionClientsRepositoryKey)
  return useQuery({
    queryKey: [...produccionClientKeys.all, 'quotation-client-options'],
    queryFn: () =>
      fetchAllPages(
        (page, limit) => clients.getList({ applicationSlug: PRODUCCION_APP_SLUG, page, limit, isActive: true }),
        100,
      ),
    staleTime: 60_000,
  })
}

/** Todos los muebles activos del catálogo (sin fichas a medida), para «Agregar de catálogo». */
export function useProduccionActiveCatalog(enabled: Ref<boolean> | boolean = true) {
  const catalog = useService(produccionCatalogRepositoryKey)
  return useQuery({
    queryKey: [...produccionCatalogKeys.all, 'quotation-catalog-options'],
    queryFn: () =>
      fetchAllPages((page, limit) => catalog.getList({ page, limit, isActive: true, includeCustom: false }), 100),
    staleTime: 60_000,
    enabled: computed(() => unref(enabled)),
  })
}
