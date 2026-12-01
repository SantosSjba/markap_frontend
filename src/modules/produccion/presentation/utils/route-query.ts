/** Valor de texto de un parámetro de la URL (`?x=`): el primero si viene repetido, `''` si falta. */
export function queryString(v: unknown): string {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}
