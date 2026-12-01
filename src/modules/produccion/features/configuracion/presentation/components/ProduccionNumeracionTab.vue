<script setup lang="ts">
import { ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { buildProduccionCode } from '../../../../domain/produccion-code'
import {
  PRODUCCION_NUMBERING_LABELS,
  type ProduccionNumberingSeriesDTO,
} from '../../domain/config.types'
import { useProduccionPatchNumbering } from '../composables/useProduccionConfig'

/** Prefijo y correlativo por serie, con vista previa del código tal como lo arma el backend. */
const props = defineProps<{ series: ProduccionNumberingSeriesDTO[]; canWrite: boolean }>()

const EXAMPLE_YEAR = new Date().getFullYear()
/** Series cuyo código lleva año y cliente/proveedor (`PREFIJO-AÑO-PARTE-0001`). El mueble solo lleva prefijo. */
const PARTY_EXAMPLE: Record<string, string> = {
  QUOTATION: 'PEREZ',
  ORDER: 'PEREZ',
  WORK_ORDER: 'PEREZ',
  DELIVERY: 'PEREZ',
  PURCHASE_ORDER: 'MADERERA',
}

interface Draft {
  prefix: string
  lastNumber: string | number
}
const drafts = ref<Record<string, Draft>>({})
watch(
  () => props.series,
  (rows) => {
    drafts.value = Object.fromEntries(
      rows.map((s) => [s.seriesKey, { prefix: s.prefix, lastNumber: s.lastNumber }]),
    )
  },
  { immediate: true, deep: true },
)

function preview(key: string): string {
  const d = drafts.value[key]
  const prefix = d?.prefix?.trim()
  if (!prefix) return '—'
  const seq = Math.max(0, Number(d?.lastNumber) || 0) + 1
  const party = PARTY_EXAMPLE[key]
  return buildProduccionCode({ prefix, year: party ? EXAMPLE_YEAR : null, party, seq })
}
function isDirty(s: ProduccionNumberingSeriesDTO) {
  const d = drafts.value[s.seriesKey]
  return !!d && (d.prefix.trim() !== s.prefix || d.lastNumber === '' || Number(d.lastNumber) !== s.lastNumber)
}

const { mutate: patch, isPending } = useProduccionPatchNumbering()
const savingKey = ref('')
async function save(s: ProduccionNumberingSeriesDTO) {
  const d = drafts.value[s.seriesKey]
  if (!d) return
  const prefix = d.prefix.trim()
  const raw = d.lastNumber
  const lastNumber = Number(raw)
  if (raw === '' || raw === null || raw === undefined) {
    void markapAlert.toast.warning('Indique el último número usado')
    return
  }
  if (!prefix) {
    void markapAlert.toast.warning('El prefijo es obligatorio')
    return
  }
  if (!Number.isInteger(lastNumber) || lastNumber < 0) {
    void markapAlert.toast.warning('El último número debe ser un entero desde 0')
    return
  }
  if (lastNumber < s.lastNumber) {
    const ok = await markapAlert.confirm({
      title: 'Bajar el correlativo',
      text: `El último número pasa de ${s.lastNumber} a ${lastNumber}; puede generar códigos repetidos.`,
      confirmText: 'Sí, guardar',
      icon: 'warning',
    })
    if (!ok) return
  }
  savingKey.value = s.seriesKey
  patch({ seriesKey: s.seriesKey, body: { prefix, lastNumber } })
}
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-2">
    <FormSectionCard
      v-for="s in series"
      :key="s.seriesKey"
      :title="PRODUCCION_NUMBERING_LABELS[s.seriesKey] ?? s.seriesKey"
      :subtitle="s.seriesKey === 'FURNITURE' ? 'Código del mueble del catálogo' : 'Código automático del documento'"
      icon="lucide:hash"
      show-icon
    >
      <div v-if="drafts[s.seriesKey]" class="space-y-4">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormInput v-model="drafts[s.seriesKey]!.prefix" label="Prefijo" required :disabled="!canWrite" input-class="font-mono uppercase" help="Letras con las que empieza el código (ej. COT para cotizaciones). Cambiarlo solo afecta a los documentos nuevos." />
          <FormInput v-model="drafts[s.seriesKey]!.lastNumber" type="number" min="0" label="Último número usado" help="El siguiente documento tomará este número + 1. Si pone 120, el próximo será 0121. Bajarlo puede repetir códigos." required :error="drafts[s.seriesKey]!.lastNumber === '' ? 'Indique un número' : undefined" :disabled="!canWrite" />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 px-4 py-3 dark:bg-white/3">
          <span class="inline-flex items-center gap-1 text-theme-xs text-gray-500 dark:text-gray-400">
            Próximo código
            <HelpTooltip
              title="Vista previa"
              :text="s.seriesKey === 'FURNITURE' ? 'Así se verá el código del próximo mueble: prefijo y correlativo de 4 dígitos.' : 'Así se verá el próximo código: prefijo, año, cliente o proveedor y correlativo de 4 dígitos. Aquí se usa un nombre de ejemplo.'"
              :size="13"
              width="w-64"
            />
          </span>
          <span class="font-mono text-sm font-semibold text-gray-800 dark:text-white/90">{{ preview(s.seriesKey) }}</span>
        </div>
        <div v-if="canWrite" class="flex justify-end">
          <BaseButton
            variant="primary"
            size="sm"
            icon="lucide:save"
            class="w-full sm:w-auto"
            :disabled="!isDirty(s)"
            :loading="isPending && savingKey === s.seriesKey"
            @click="save(s)"
          >
            Guardar serie
          </BaseButton>
        </div>
      </div>
    </FormSectionCard>
    <p class="text-theme-xs text-gray-500 dark:text-gray-400 lg:col-span-2">
      Ejemplo con cliente «PEREZ» y el año en curso; el correlativo siempre lleva 4 dígitos. Los documentos ya emitidos conservan su código.
    </p>
  </div>
</template>
