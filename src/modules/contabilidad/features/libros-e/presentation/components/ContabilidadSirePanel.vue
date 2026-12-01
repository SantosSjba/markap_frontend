<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FileDropzone from '@shared/presentation/components/forms/FileDropzone.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { formatMoney } from '@shared/utils/money'
import {
  flattenSireDifferences,
  sireDifferenceCount,
  sireFileName,
  type SireDifferenceRow,
} from '../../domain/ple.rules'
import type {
  ContabilidadSireBook,
  ContabilidadSireComparisonDTO,
  ContabilidadSireOpportunity,
} from '../../domain/ple.types'
import { useContabilidadSireCompare, useContabilidadSireGenerate } from '../composables/useContabilidadPle'

/**
 * SIRE (RVIE ventas / RCE compras): comparar la propuesta de SUNAT con lo registrado y
 * generar el archivo de reemplazo (02) o de ajuste posterior (03).
 */
const props = defineProps<{ periodId: string; year: number; month: number; ruc: string | null }>()

const { canWrite } = useApplicationAccess('contabilidad')
const bookTabs = [
  { id: 'RVIE', label: 'Ventas (RVIE)', icon: 'lucide:book-up' },
  { id: 'RCE', label: 'Compras (RCE)', icon: 'lucide:book-down' },
] as const
const book = ref<ContabilidadSireBook>('RVIE')
const opportunity = ref<ContabilidadSireOpportunity>('02')
const correlative = ref('1')
const proposalFile = ref<File | File[] | null>(null)
const comparison = ref<ContabilidadSireComparisonDTO | null>(null)

watch(book, () => {
  comparison.value = null
  proposalFile.value = null
})

const opportunityOptions = [
  {
    value: '02',
    label: 'Reemplazo de la propuesta',
    description: 'Antes de generar el registro: reemplaza la propuesta de SUNAT por lo registrado en MARKAP.',
    icon: 'lucide:replace',
  },
  {
    value: '03',
    label: 'Ajuste posterior',
    description: 'Después de generado el registro: corrige o agrega comprobantes de un periodo ya generado.',
    icon: 'lucide:file-pen-line',
  },
]

const correlativeNumber = computed(() => (opportunity.value === '03' ? Number(correlative.value) || 0 : 0))
const previewName = computed(() =>
  props.ruc
    ? sireFileName({
        ruc: props.ruc,
        year: props.year,
        month: props.month,
        book: book.value,
        opportunity: opportunity.value,
        hasContent: true,
        correlative: correlativeNumber.value,
      })
    : null,
)

const generate = useContabilidadSireGenerate()
const compare = useContabilidadSireCompare()

function onGenerate() {
  generate.mutate({
    periodId: props.periodId,
    book: book.value,
    opportunity: opportunity.value,
    correlative: opportunity.value === '03' ? correlativeNumber.value : undefined,
  })
}

async function onCompare() {
  const file = Array.isArray(proposalFile.value) ? proposalFile.value[0] : proposalFile.value
  if (!file) return
  try {
    comparison.value = await compare.mutateAsync({ periodId: props.periodId, book: book.value, file })
  } catch {
    comparison.value = null
  }
}

const diffRows = computed(() => (comparison.value ? flattenSireDifferences(comparison.value) : []))
const diffCount = computed(() => (comparison.value ? sireDifferenceCount(comparison.value) : 0))
const pen = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === '' ? '—' : formatMoney(Number(v), 'PEN')

const kindLabel: Record<SireDifferenceRow['kind'], string> = {
  ONLY_PROPOSAL: 'Solo en la propuesta',
  ONLY_APP: 'Solo en MARKAP',
  AMOUNT: 'Montos distintos',
}
const kindVariant: Record<SireDifferenceRow['kind'], 'warning' | 'info' | 'error'> = {
  ONLY_PROPOSAL: 'warning',
  ONLY_APP: 'info',
  AMOUNT: 'error',
}
const diffColumns: DataTableColumn[] = [
  {
    key: 'kind',
    label: 'Diferencia',
    help: 'Solo en la propuesta: SUNAT lo tiene y MARKAP no (falta registrarlo). Solo en MARKAP: falta en SUNAT (se incluirá al reemplazar). Montos distintos: el campo no coincide.',
  },
  { key: 'doc', label: 'Comprobante', help: 'Tipo (tabla 10), serie y número.' },
  { key: 'counterparty', label: 'Contraparte' },
  { key: 'field', label: 'Campo' },
  { key: 'proposal', label: 'Propuesta SUNAT', align: 'right' },
  { key: 'app', label: 'MARKAP', align: 'right' },
  { key: 'difference', label: 'Diferencia', align: 'right' },
]

const flowHelp = [
  { term: '1. Propuesta', text: 'SUNAT arma la propuesta del registro con los comprobantes electrónicos que recibió. Descárguela de SIRE (TXT o ZIP).' },
  { term: '2. Comparar', text: 'Súbala aquí para ver qué comprobantes faltan o tienen montos distintos frente a lo registrado en MARKAP.' },
  { term: '3. Aceptar o reemplazar', text: 'Si coincide, acéptela en SIRE. Si no, genere aquí el archivo de reemplazo (02) e impórtelo en SIRE.' },
  { term: '4. Generar', text: 'En SIRE genere el registro del periodo. Las correcciones posteriores van como ajuste (03) con correlativo.' },
  { term: 'Subsanación', text: 'Hasta el 28/02/2027 los registros de periodos anteriores se pueden subsanar sin multa (RSNATI 000041-2026).' },
]
</script>

<template>
  <div class="space-y-6">
    <BaseAlert type="info" title="SIRE reemplaza a los formatos 14.1 y 8.1 del PLE">
      Los registros de ventas (RVIE) y compras (RCE) se llevan en el SIRE de SUNAT: propuesta → aceptar o reemplazar →
      generar. Hasta el 28/02/2027 puede subsanar periodos anteriores sin multa.
    </BaseAlert>

    <BaseTabs v-model="book" :tabs="bookTabs" variant="segmented" />

    <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
      <div class="space-y-6 xl:col-span-2">
        <FormSectionCard
          title="Comparar con la propuesta de SUNAT"
          subtitle="Archivo TXT o ZIP descargado de SIRE"
          :help-items="flowHelp"
        >
          <div class="space-y-4">
            <FileDropzone
              v-model="proposalFile"
              accept=".txt,.zip"
              :max-size="20 * 1024 * 1024"
              label="Propuesta SUNAT"
              hint="Máximo 20 MB. Debe corresponder al mismo RUC, periodo y registro."
            />
            <div class="flex justify-end">
              <BaseButton variant="primary" icon="lucide:git-compare" :disabled="!proposalFile" :loading="compare.isPending.value" loading-text="Comparando..." @click="onCompare">
                Comparar
              </BaseButton>
            </div>
          </div>
        </FormSectionCard>

        <template v-if="comparison">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatsCard compact title="En la propuesta" :value="Number(comparison.proposalCount).toLocaleString('es-PE')" help="Comprobantes que trae el archivo de SUNAT.">
              <template #icon><AppIcon icon="lucide:file-down" :size="20" /></template>
            </StatsCard>
            <StatsCard compact title="En MARKAP" :value="Number(comparison.appCount).toLocaleString('es-PE')" help="Comprobantes registrados en el periodo.">
              <template #icon><AppIcon icon="lucide:database" :size="20" /></template>
            </StatsCard>
            <StatsCard compact title="Coinciden" :value="Number(comparison.matchedCount).toLocaleString('es-PE')" help="Mismo comprobante y mismos montos en ambos.">
              <template #icon><AppIcon icon="lucide:circle-check" :size="20" /></template>
            </StatsCard>
            <StatsCard compact title="Diferencias" :value="Number(diffCount).toLocaleString('es-PE')" help="Comprobantes que faltan en uno de los lados o con montos distintos.">
              <template #icon><AppIcon icon="lucide:triangle-alert" :size="20" /></template>
            </StatsCard>
          </div>
          <BaseAlert v-if="diffCount === 0" type="success" title="La propuesta coincide">
            Puede aceptarla en SIRE y generar el registro.
          </BaseAlert>
          <BaseCard padding="none" class="block overflow-hidden">
            <DataTable :columns="diffColumns" :data="diffRows" row-key="rowKey" empty-text="Sin diferencias.">
              <template #row="{ row }">
                <td class="px-4 py-3">
                  <Badge :variant="kindVariant[(row as SireDifferenceRow).kind]">{{ kindLabel[(row as SireDifferenceRow).kind] }}</Badge>
                </td>
                <td class="px-4 py-3 font-mono text-sm">
                  {{ (row as SireDifferenceRow).docType }} {{ (row as SireDifferenceRow).series }}-{{ (row as SireDifferenceRow).number }}
                </td>
                <td class="px-4 py-3 text-sm">
                  <span class="block">{{ (row as SireDifferenceRow).counterpartyName || '—' }}</span>
                  <span class="block font-mono text-xs text-gray-400">{{ (row as SireDifferenceRow).counterpartyDoc }}</span>
                </td>
                <td class="px-4 py-3 text-sm">{{ (row as SireDifferenceRow).field ?? '—' }}</td>
                <td class="px-4 py-3 text-right font-mono text-sm">{{ (row as SireDifferenceRow).proposal ?? '—' }}</td>
                <td class="px-4 py-3 text-right font-mono text-sm">{{ (row as SireDifferenceRow).app ?? '—' }}</td>
                <td class="px-4 py-3 text-right font-mono text-sm font-semibold">{{ (row as SireDifferenceRow).difference ?? '—' }}</td>
              </template>
            </DataTable>
          </BaseCard>
          <BaseCard class="block">
            <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Totales</h3>
            <table class="w-full text-sm">
              <thead>
                <tr class="text-xs text-gray-500 dark:text-gray-400">
                  <th class="py-1 text-left font-medium"></th>
                  <th class="py-1 text-right font-medium">Base</th>
                  <th class="py-1 text-right font-medium">IGV</th>
                  <th class="py-1 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr class="border-t border-gray-100 dark:border-gray-800">
                  <td class="py-2">Propuesta SUNAT</td>
                  <td class="py-2 text-right font-mono">{{ pen(comparison.totals.proposal.taxableBase) }}</td>
                  <td class="py-2 text-right font-mono">{{ pen(comparison.totals.proposal.igv) }}</td>
                  <td class="py-2 text-right font-mono">{{ pen(comparison.totals.proposal.total) }}</td>
                </tr>
                <tr class="border-t border-gray-100 dark:border-gray-800">
                  <td class="py-2">MARKAP</td>
                  <td class="py-2 text-right font-mono">{{ pen(comparison.totals.app.taxableBase) }}</td>
                  <td class="py-2 text-right font-mono">{{ pen(comparison.totals.app.igv) }}</td>
                  <td class="py-2 text-right font-mono">{{ pen(comparison.totals.app.total) }}</td>
                </tr>
              </tbody>
            </table>
          </BaseCard>
        </template>
      </div>

      <aside class="space-y-4 xl:sticky xl:top-24">
        <FormSectionCard title="Generar archivo" subtitle="Para importar en SIRE">
          <div class="space-y-4">
            <OptionCardGroup
              v-model="opportunity"
              :options="opportunityOptions"
              :columns="1"
              label="Tipo de archivo"
              help="Código de oportunidad (CC) del nombre del archivo: 02 reemplazo de la propuesta, 03 ajuste posterior."
            />
            <FormInput
              v-if="opportunity === '03'"
              v-model="correlative"
              type="number"
              min="0"
              max="99"
              step="1"
              label="Correlativo del ajuste"
              help="Número de ajuste del periodo (01, 02…). Va al final del nombre del archivo."
            />
            <div class="rounded-lg border border-gray-200 p-3 dark:border-gray-800">
              <p class="mb-1 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">Nombre oficial</p>
              <p class="font-mono text-xs break-all text-gray-800 dark:text-white/90">
                {{ previewName ?? 'Configure el RUC de la empresa' }}
              </p>
            </div>
            <BaseButton
              v-if="canWrite"
              variant="primary"
              block
              icon="lucide:download"
              :loading="generate.isPending.value"
              loading-text="Generando..."
              @click="onGenerate"
            >
              Generar y descargar
            </BaseButton>
          </div>
        </FormSectionCard>
      </aside>
    </div>
  </div>
</template>
