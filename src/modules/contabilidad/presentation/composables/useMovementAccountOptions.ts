import { computed, ref } from 'vue'
import type { ContabilidadAccountDTO } from '../../features/plan-cuentas/domain/account.types'
import { useContabilidadAccountsTree } from '../../features/plan-cuentas/presentation/composables/useContabilidadAccounts'

/**
 * Cuentas de movimiento activas del plan contable, opcionalmente filtradas por prefijo
 * (p. ej. ['70'] ingresos, ['60', '63', '65'] compras y gastos). Si el filtro deja la lista
 * vacía se devuelven todas para no bloquear el registro. Ordenadas por código.
 */
export function useMovementAccountOptions(prefixes: string[] = [], exclude: () => Set<string> = () => new Set()) {
  const search = ref('')
  const query = useContabilidadAccountsTree(search)
  const all = computed(() => {
    const out: { value: string; label: string; code: string }[] = []
    const walk = (nodes: ContabilidadAccountDTO[]) => {
      for (const n of nodes) {
        if (n.isMovement && n.isActive) out.push({ value: n.id, label: `${n.code} — ${n.name}`, code: n.code })
        if (n.children?.length) walk(n.children)
      }
    }
    walk(query.data.value?.tree ?? [])
    // Orden por código (jerárquico: 60, 601, 6011, 603…): el árbol puede venir desordenado.
    return out.sort((a, b) => a.code.localeCompare(b.code))
  })
  const options = computed(() => {
    const excluded = exclude()
    const base = all.value.filter((o) => !excluded.has(o.value))
    if (!prefixes.length) return base
    const filtered = base.filter((o) => prefixes.some((p) => o.code.startsWith(p)))
    return filtered.length ? filtered : base
  })
  return { options, isLoading: computed(() => query.isLoading.value) }
}
