export function formatPercent(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return '—'
  return `${Number(v).toFixed(1)} %`
}

export const LABOR_STAGES = ['Corte', 'Ensamble', 'Acabados', 'General'] as const
