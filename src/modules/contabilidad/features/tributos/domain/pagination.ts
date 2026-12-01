/** Paginación en cliente para listados que la API entrega completos por periodo. */
export function paginateRows<T>(rows: readonly T[], page: number, pageSize: number): T[] {
  const size = Math.max(1, Math.floor(pageSize))
  const totalPages = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(Math.max(1, Math.floor(page)), totalPages)
  return rows.slice((current - 1) * size, current * size)
}

/** Filtro de texto sin tildes ni mayúsculas sobre los campos indicados. */
export function matchesSearch(term: string, ...fields: (string | number | null | undefined)[]): boolean {
  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLocaleLowerCase('es-PE')
  const q = normalize(term.trim())
  if (!q) return true
  return fields.some((f) => f !== null && f !== undefined && normalize(String(f)).includes(q))
}
