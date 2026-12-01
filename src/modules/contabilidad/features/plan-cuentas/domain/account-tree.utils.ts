import type { ContabilidadAccountDTO } from './account.types'
export function flattenAccountTree(tree: ContabilidadAccountDTO[]): ContabilidadAccountDTO[] {
  const out: ContabilidadAccountDTO[] = []
  const walk = (nodes: ContabilidadAccountDTO[]) => {
    for (const node of nodes) {
      out.push(node)
      if (node.children?.length) walk(node.children)
    }
  }
  walk(tree)
  return out
}

export type VisibleAccountRow = ContabilidadAccountDTO & {
  depth: number
  hasChildren: boolean
}

export function buildVisibleAccountRows(
  tree: ContabilidadAccountDTO[],
  expandedIds: Set<string>,
  searchActive: boolean,
): VisibleAccountRow[] {
  if (searchActive) {
    return flattenAccountTree(tree).map((row) => ({
      ...row,
      depth: Math.max(0, row.level - 1),
      hasChildren: Boolean(row.children?.length),
    }))
  }

  const rows: VisibleAccountRow[] = []

  const walk = (nodes: ContabilidadAccountDTO[], depth: number) => {
    for (const node of nodes) {
      const hasChildren = Boolean(node.children?.length)
      rows.push({ ...node, depth, hasChildren })
      if (hasChildren && expandedIds.has(node.id)) {
        walk(node.children!, depth + 1)
      }
    }
  }

  walk(tree, 0)
  return rows
}

export function collectExpandableIds(tree: ContabilidadAccountDTO[]): string[] {
  const ids: string[] = []
  const walk = (nodes: ContabilidadAccountDTO[]) => {
    for (const node of nodes) {
      if (node.children?.length) {
        ids.push(node.id)
        walk(node.children)
      }
    }
  }
  walk(tree)
  return ids
}

export interface AccountFilters {
  search: string
  accountType: string
  level: string
  /** '' todas · 'MOVEMENT' solo movimiento · 'TITLE' solo título */
  kind: string
  showInactive: boolean
}

function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es-PE')
}

/** ¿Hay algún filtro que obligue a mostrar la lista plana? */
export function hasListFilters(f: AccountFilters): boolean {
  return Boolean(f.search.trim() || f.accountType || f.level || f.kind)
}

/** Filtra la lista plana de cuentas (orden por código). */
export function filterAccounts(
  flat: ContabilidadAccountDTO[],
  f: AccountFilters,
): ContabilidadAccountDTO[] {
  const q = normalize(f.search.trim())
  return flat
    .filter((a) => {
      if (!f.showInactive && !a.isActive) return false
      if (f.accountType && a.accountType !== f.accountType) return false
      if (f.level && String(a.level) !== f.level) return false
      if (f.kind === 'MOVEMENT' && !a.isMovement) return false
      if (f.kind === 'TITLE' && a.isMovement) return false
      if (q && !normalize(`${a.code} ${a.name}`).includes(q)) return false
      return true
    })
    .sort((a, b) => a.code.localeCompare(b.code))
}

/** Quita del árbol las cuentas inactivas (y sus hijas). */
export function pruneInactive(tree: ContabilidadAccountDTO[]): ContabilidadAccountDTO[] {
  return tree
    .filter((n) => n.isActive)
    .map((n) => ({ ...n, children: n.children ? pruneInactive(n.children) : undefined }))
}
