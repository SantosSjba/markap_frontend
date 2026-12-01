<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SectionIntro from '@shared/presentation/components/ui/SectionIntro.vue'
import { useContabilidadPatchDocumentSeries } from '../composables/useContabilidadConfig'
import {
  CONTABILIDAD_DOCUMENT_SERIES_LABELS,
  CONTABILIDAD_DOCUMENT_SERIES_ORDER,
  type ContabilidadDocumentSeriesDTO,
} from '../../domain/config.types'
import {
  expectedSeriesPrefix,
  normalizeSeries,
  previewNextNumber,
  validateDocumentSeries,
} from '../../domain/series-validator'
/**
 * Series y numeración de comprobantes electrónicos: serie SUNAT (F### / B###),
 * último correlativo emitido, dígitos y vista previa del próximo número.
 */

const props = defineProps<{ series: ContabilidadDocumentSeriesDTO[]; canWrite: boolean }>()

const { mutate: patchSeries, isPending: saving } = useContabilidadPatchDocumentSeries()
const savingKey = ref<string | null>(null)

interface RowDraft {
  sunatSeries: string
  lastNumber: string
  padLength: string
  isActive: boolean
}
const drafts = ref<Record<string, RowDraft>>({})

watch(
  () => props.series,
  (rows) => {
    const map: Record<string, RowDraft> = {}
    for (const row of rows ?? []) {
      map[row.seriesKey] = {
        sunatSeries: row.sunatSeries,
        lastNumber: String(row.lastNumber ?? 0),
        padLength: String(row.padLength ?? 8),
        isActive: row.isActive,
      }
    }
    drafts.value = map
  },
  { immediate: true },
)

const rows = computed(() =>
  [...(props.series ?? [])].sort((a, b) => {
    const ia = CONTABILIDAD_DOCUMENT_SERIES_ORDER.indexOf(a.seriesKey)
    const ib = CONTABILIDAD_DOCUMENT_SERIES_ORDER.indexOf(b.seriesKey)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  }),
)

const columns: DataTableColumn[] = [
  { key: 'type', label: 'Comprobante', card: 'title' },
  {
    key: 'series',
    label: 'Serie',
    help: '4 caracteres. Facturas y sus notas empiezan con F (F001, FC01); boletas y sus notas con B (B001, BC01).',
  },
  {
    key: 'last',
    label: 'Último N.º',
    help: 'Último correlativo emitido. El siguiente comprobante usará este número + 1. No lo baje si ya emitió comprobantes: SUNAT rechaza números repetidos.',
  },
  { key: 'pad', label: 'Dígitos', help: 'Cantidad de dígitos del correlativo (máximo 8). Ej. 8 → F001-00000001.' },
  { key: 'next', label: 'Próximo', help: 'Vista previa del número que tendrá el próximo comprobante.' },
  { key: 'active', label: 'Activa', help: 'Una serie inactiva no se ofrece al emitir comprobantes.' },
  { key: 'actions', label: '', align: 'right', card: 'actions' },
]

function label(key: string) {
  return CONTABILIDAD_DOCUMENT_SERIES_LABELS[key] ?? 'Otro comprobante'
}

function seriesError(key: string): string | undefined {
  const d = drafts.value[key]
  if (!d) return undefined
  return validateDocumentSeries(key, d.sunatSeries) ?? undefined
}

function numberError(key: string): string | undefined {
  const d = drafts.value[key]
  if (!d) return undefined
  const last = Number(d.lastNumber)
  if (!Number.isInteger(last) || last < 0) return 'Número entero (0 o más).'
  const pad = Number(d.padLength)
  if (!Number.isInteger(pad) || pad < 1 || pad > 8) return 'Dígitos entre 1 y 8.'
  if (String(last + 1).length > pad) return 'El correlativo no cabe en los dígitos.'
  return undefined
}

function preview(key: string): string {
  const d = drafts.value[key]
  if (!d) return '—'
  return previewNextNumber(d.sunatSeries, Number(d.lastNumber), Number(d.padLength))
}

function isDirty(row: ContabilidadDocumentSeriesDTO): boolean {
  const d = drafts.value[row.seriesKey]
  if (!d) return false
  return (
    normalizeSeries(d.sunatSeries) !== row.sunatSeries ||
    Number(d.lastNumber) !== row.lastNumber ||
    Number(d.padLength) !== row.padLength ||
    d.isActive !== row.isActive
  )
}

function save(row: ContabilidadDocumentSeriesDTO) {
  const d = drafts.value[row.seriesKey]
  if (!d || seriesError(row.seriesKey) || numberError(row.seriesKey)) return
  savingKey.value = row.seriesKey
  patchSeries(
    {
      seriesKey: row.seriesKey,
      body: {
        sunatSeries: normalizeSeries(d.sunatSeries),
        lastNumber: Number(d.lastNumber),
        padLength: Number(d.padLength),
        isActive: d.isActive,
      },
    },
    { onSettled: () => (savingKey.value = null) },
  )
}

const asRow = (r: unknown) => r as ContabilidadDocumentSeriesDTO
</script>

<template>
  <div class="space-y-4">
    <SectionIntro
      title="Series de comprobantes"
      subtitle="Serie y correlativo de cada tipo de comprobante electrónico. Guarde cada fila por separado."
      :help="[
        { term: 'Serie', text: '4 caracteres alfanuméricos. Facturas y sus notas empiezan con F (F001, FC01); boletas y sus notas con B (B001, BC01).' },
        { term: 'Correlativo', text: 'Se asigna automáticamente al emitir, sin saltos. Solo ajústelo al migrar desde otro sistema.' },
      ]"
    />
    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="rows" row-key="seriesKey" empty-text="No hay series configuradas.">
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm font-medium text-gray-800 dark:text-white/90">
            {{ label(asRow(row).seriesKey) }}
            <span class="block text-theme-xs font-normal text-gray-400 dark:text-gray-500">
              Empieza con {{ expectedSeriesPrefix(asRow(row).seriesKey) }}
            </span>
          </td>
          <td class="px-4 py-3">
            <FormInput
              v-if="drafts[asRow(row).seriesKey]"
              v-model="drafts[asRow(row).seriesKey]!.sunatSeries"
              size="sm"
              class="w-28"
              maxlength="4"
              input-class="uppercase font-mono"
              :error="seriesError(asRow(row).seriesKey)"
              :disabled="!canWrite"
            />
          </td>
          <td class="px-4 py-3">
            <FormInput
              v-if="drafts[asRow(row).seriesKey]"
              v-model="drafts[asRow(row).seriesKey]!.lastNumber"
              size="sm"
              class="w-28"
              inputmode="numeric"
              :error="numberError(asRow(row).seriesKey)"
              :disabled="!canWrite"
            />
          </td>
          <td class="px-4 py-3">
            <FormInput
              v-if="drafts[asRow(row).seriesKey]"
              v-model="drafts[asRow(row).seriesKey]!.padLength"
              size="sm"
              class="w-20"
              inputmode="numeric"
              :disabled="!canWrite"
            />
          </td>
          <td class="px-4 py-3 font-mono text-sm text-gray-600 dark:text-gray-300">
            {{ preview(asRow(row).seriesKey) }}
          </td>
          <td class="px-4 py-3">
            <FormCheckbox
              v-if="drafts[asRow(row).seriesKey]"
              v-model="drafts[asRow(row).seriesKey]!.isActive"
              :disabled="!canWrite"
            />
          </td>
          <td class="px-4 py-3 text-right">
            <BaseButton
              v-if="canWrite"
              size="sm"
              :variant="isDirty(asRow(row)) ? 'primary' : 'outline'"
              icon="lucide:save"
              :disabled="!isDirty(asRow(row)) || !!seriesError(asRow(row).seriesKey) || !!numberError(asRow(row).seriesKey)"
              :loading="saving && savingKey === asRow(row).seriesKey"
              @click="save(asRow(row))"
            >
              Guardar
            </BaseButton>
          </td>
        </template>
      </DataTable>
    </BaseCard>
  </div>
</template>
