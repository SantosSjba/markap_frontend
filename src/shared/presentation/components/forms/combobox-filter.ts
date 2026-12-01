/**
 * Lógica pura de FormCombobox: filtrado por texto (sin mayúsculas ni tildes) y
 * congelado de la lista mientras el desplegable se cierra.
 */
export interface ComboboxOption {
  value: string
  label: string
  description?: string
  disabled?: boolean
}

export const normalizeSearchText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es-PE')

/**
 * Opciones visibles para un texto de búsqueda. Si el texto coincide con la etiqueta de
 * la opción elegida (el input la muestra) no es una búsqueda: se listan todas.
 */
export function filterComboboxOptions<T extends ComboboxOption>(
  options: readonly T[],
  search: string,
  selectedLabel: string,
  maxVisible: number,
): T[] {
  const raw = search.trim()
  const q = normalizeSearchText(raw === selectedLabel ? '' : raw)
  const list = q
    ? options.filter((o) => normalizeSearchText(`${o.label} ${o.description ?? ''}`).includes(q))
    : options
  return list.slice(0, maxVisible)
}
