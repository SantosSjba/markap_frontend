export function formatDimensions(
  width: number | null | undefined,
  depth: number | null | undefined,
  height: number | null | undefined,
): string {
  if (width == null && depth == null && height == null) return '—'
  const w = width != null ? `${width}` : '—'
  const d = depth != null ? `${depth}` : '—'
  const h = height != null ? `${height}` : '—'
  return `${w} × ${d} × ${h} cm`
}

