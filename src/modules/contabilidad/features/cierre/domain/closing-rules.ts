/** Reglas puras del cierre mensual (sin framework). */

/**
 * Lista legible de periodos: hasta 4 se nombran todos; si son más, el primero y los
 * dos últimos con el total («Enero 2025, …, Septiembre 2026, Noviembre 2026 (21 meses)»).
 */
export function summarizePeriodLabels(labels: readonly string[]): string {
  if (labels.length <= 4) return labels.join(', ')
  return `${labels[0]}, …, ${labels.slice(-2).join(', ')} (${labels.length} meses)`
}

/** Texto del aviso del panel de cierre: qué se cerrará realmente y qué lo impide. */
export function closingScopeNotice(p: {
  autoClosePeriods: readonly { label: string }[]
  blockingPeriods?: readonly { label: string }[]
  pendingAutoClosePeriods?: readonly { label: string }[]
}): { type: 'info' | 'warning'; text: string } | null {
  const blocking = p.blockingPeriods ?? []
  if (blocking.length) {
    const pending = p.pendingAutoClosePeriods ?? []
    const first = `Primero cierre ${summarizePeriodLabels(blocking.map((b) => b.label))}: ${blocking.length === 1 ? 'tiene' : 'tienen'} asientos y sigue${blocking.length === 1 ? '' : 'n'} abierto${blocking.length === 1 ? '' : 's'}.`
    return {
      type: 'warning',
      text: pending.length
        ? `${first} Después, al cerrar este mes también se cerrarán los meses vacíos: ${summarizePeriodLabels(pending.map((a) => a.label))}.`
        : first,
    }
  }
  if (p.autoClosePeriods.length) {
    return {
      type: 'info',
      text: `También se ${p.autoClosePeriods.length === 1 ? 'cerrará' : 'cerrarán'} (sin asientos): ${summarizePeriodLabels(p.autoClosePeriods.map((a) => a.label))}.`,
    }
  }
  return null
}
