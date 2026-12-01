import { computed, type ComputedRef, type Ref } from 'vue'
import {
  detraccionToRow,
  perceptionToRow,
  retentionToRow,
  type WithholdingRow,
} from '../../domain/taxes.rules'
import type { WithholdingKind } from '../../domain/taxes.types'
import {
  useContabilidadDetracciones,
  useContabilidadPerceptions,
  useContabilidadRetentions,
} from './useContabilidadTaxes'

/** Filas unificadas del tipo pedido (solo consulta el endpoint de ese tipo). */
export function useWithholdingRows(
  kind: WithholdingKind,
  params: Ref<Record<string, string | undefined>>,
): {
  rows: ComputedRef<WithholdingRow[]>
  isLoading: ComputedRef<boolean>
  statusLabels: ComputedRef<Record<string, string> | undefined>
} {
  if (kind === 'DETRACCION') {
    const q = useContabilidadDetracciones(params)
    return {
      rows: computed(() => (q.data.value?.detracciones ?? []).map(detraccionToRow)),
      isLoading: computed(() => q.isLoading.value),
      statusLabels: computed(() => q.data.value?.statusLabels),
    }
  }
  if (kind === 'RETENCION') {
    const q = useContabilidadRetentions(params)
    return {
      rows: computed(() => (q.data.value?.retentions ?? []).map(retentionToRow)),
      isLoading: computed(() => q.isLoading.value),
      statusLabels: computed(() => q.data.value?.statusLabels),
    }
  }
  const q = useContabilidadPerceptions(params)
  return {
    rows: computed(() => (q.data.value?.perceptions ?? []).map(perceptionToRow)),
    isLoading: computed(() => q.isLoading.value),
    statusLabels: computed(() => q.data.value?.statusLabels),
  }
}
