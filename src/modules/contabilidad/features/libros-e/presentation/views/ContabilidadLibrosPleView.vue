<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatDateTime } from '@shared/utils/formatters'
import { formatMoney } from '@shared/utils/money'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { useContabilidadActiveLegalEntity } from '../../../../presentation/composables/useContabilidadActiveLegalEntity'
import { formatPeriodName } from '../../../tributos/domain/taxes.rules'
import { countLabel, isReplacedBySire, pleFileName, pleFormatLabel } from '../../domain/ple.rules'
import {
  PLE_BRACKET_LABELS,
  PLE_EXPORT_STATUS_LABELS,
  type ContabilidadPleExportLogDTO,
  type ContabilidadPleGenerateResultDTO,
  type ContabilidadPleValidationIssueDTO,
} from '../../domain/ple.types'
import {
  useContabilidadDownloadPleBook,
  useContabilidadDownloadPleZip,
  useContabilidadGeneratePle,
  useContabilidadPleBooks,
  useContabilidadPleExportLogs,
  useContabilidadPleMandatoryProfile,
} from '../composables/useContabilidadPle'
import ContabilidadSirePanel from '../components/ContabilidadSirePanel.vue'

const route = useRoute()
const router = useRouter()
const { canWrite, filterActions } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const { activeLegalEntityId, entities } = useContabilidadActiveLegalEntity()
const periodId = computed(() => activePeriod.value?.id)
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)
const ruc = computed(() => entities.value?.find((e) => e.id === activeLegalEntityId.value)?.ruc ?? null)

const tabs = [
  { id: 'libros', label: 'Libros PLE', icon: 'lucide:book-open' },
  { id: 'sire', label: 'SIRE ventas y compras', icon: 'lucide:file-check-2' },
  { id: 'historial', label: 'Historial', icon: 'lucide:history' },
] as const
type PleTab = (typeof tabs)[number]['id']
const activeTab = computed<PleTab>({
  get() {
    const tab = route.query.tab
    return tabs.some((t) => t.id === tab) ? (tab as PleTab) : 'libros'
  },
  set(tab) {
    void router.replace({ query: { ...route.query, tab } })
  },
})

const { data: booksData, isLoading: loadingBooks } = useContabilidadPleBooks()
const { data: profile } = useContabilidadPleMandatoryProfile()
const { data: exportLogs, isLoading: loadingLogs } = useContabilidadPleExportLogs(periodId)

const sireObligated = computed(() => Boolean(profile.value?.sireObligated))
const mandatorySet = computed(() => new Set(profile.value?.mandatoryBookCodes ?? []))
const replacedSet = computed(
  () =>
    new Set(
      (profile.value?.books ?? [])
        .filter((b) => b.replacedBySire)
        .map((b) => b.code)
        .concat(sireObligated.value ? (booksData.value?.books ?? []).map((b) => b.code).filter(isReplacedBySire) : []),
    ),
)

interface BookRow {
  code: string
  name: string
  description: string
  mandatory: boolean
  replaced: boolean
}
const bookRows = computed<BookRow[]>(() =>
  (booksData.value?.books ?? []).map((b) => ({
    code: b.code,
    name: b.name,
    description: b.description,
    mandatory: mandatorySet.value.has(b.code),
    replaced: replacedSet.value.has(b.code),
  })),
)

const selected = ref<string[]>([])
const initialized = ref(false)
watch(
  [profile, bookRows],
  () => {
    if (initialized.value || !profile.value || !bookRows.value.length) return
    selected.value = bookRows.value.filter((b) => b.mandatory && !b.replaced).map((b) => b.code)
    initialized.value = true
  },
  { immediate: true },
)
function toggle(code: string, value: boolean) {
  selected.value = value ? [...new Set([...selected.value, code])] : selected.value.filter((c) => c !== code)
}
function selectMandatory() {
  selected.value = bookRows.value.filter((b) => b.mandatory && !b.replaced).map((b) => b.code)
}

const lastResult = ref<ContabilidadPleGenerateResultDTO | null>(null)
const generatedFile = (code: string) => lastResult.value?.files.find((f) => f.bookCode === code) ?? null
function officialName(row: BookRow) {
  const generated = generatedFile(row.code)
  if (generated) return generated.fileName
  if (!ruc.value || !activePeriod.value) return '—'
  return pleFileName({
    ruc: ruc.value,
    year: activePeriod.value.year,
    month: activePeriod.value.month,
    bookCode: row.code,
    hasContent: true,
  })
}

const generate = useContabilidadGeneratePle()
const downloadZip = useContabilidadDownloadPleZip()
const downloadBook = useContabilidadDownloadPleBook()

async function runGenerate() {
  if (!periodId.value || !selected.value.length) return
  try {
    const result = await generate.mutateAsync({ periodId: periodId.value, bookCodes: selected.value })
    lastResult.value = result
    if (result.blocked)
      void markapAlert.toast.error(`Validación con ${countLabel(result.errors.length, 'error crítico', 'errores críticos')}`)
    else if (result.warnings.length)
      void markapAlert.toast.warning(`${countLabel(result.files.length, 'libro validado', 'libros validados')} con advertencias`)
    else void markapAlert.toast.success(countLabel(result.files.length, 'libro validado', 'libros validados'))
  } catch {
    void 0
  }
}
function runZip() {
  if (!periodId.value || !selected.value.length) return
  if (lastResult.value?.blocked) {
    void markapAlert.toast.error('Corrija los errores críticos antes de descargar')
    return
  }
  downloadZip.mutate({ periodId: periodId.value, bookCodes: selected.value })
}
function bookActions(row: BookRow): ActionItem[] {
  if (row.replaced || !periodId.value) return []
  const id = periodId.value
  return filterActions([
    { label: 'Descargar TXT', icon: 'lucide:download', onClick: () => downloadBook.mutate({ periodId: id, bookCode: row.code }) },
  ])
}

const bookColumns: DataTableColumn[] = [
  { key: 'select', label: '' },
  { key: 'book', label: 'Libro', help: 'Formato de la tabla 8 del PLE (p. ej. 5.1 Libro Diario, 6.1 Libro Mayor).' },
  { key: 'mandatory', label: 'Obligación', help: 'Según su régimen y los ingresos del año anterior expresados en UIT.' },
  {
    key: 'file',
    label: 'Nombre oficial del archivo',
    help: 'LE + RUC + año + mes + 00 + libro + oportunidad + indicadores (operación, con datos = 1 / vacío = 0, moneda, versión) + .txt. Si el libro no tiene datos se genera con indicador 0.',
  },
  { key: 'status', label: 'Validación' },
  { key: 'actions', label: '', align: 'right' },
]
function bookStatus(row: BookRow) {
  const f = generatedFile(row.code)
  if (!f) return null
  const errors = f.issues.filter((i) => i.severity === 'error').length
  const warnings = f.issues.length - errors
  return { lines: f.lineCount, errors, warnings }
}

const issues = computed(() => [...(lastResult.value?.errors ?? []), ...(lastResult.value?.warnings ?? [])])
const issueColumns: DataTableColumn[] = [
  { key: 'severity', label: 'Tipo' },
  { key: 'book', label: 'Libro' },
  { key: 'line', label: 'Línea', align: 'right' },
  { key: 'message', label: 'Detalle' },
]
const logColumns: DataTableColumn[] = [
  { key: 'createdAt', label: 'Fecha' },
  { key: 'books', label: 'Libros' },
  { key: 'files', label: 'Archivos', align: 'right' },
  { key: 'issues', label: 'Errores / advertencias', align: 'right' },
  { key: 'status', label: 'Resultado' },
]
function logVariant(status: string): 'success' | 'warning' | 'error' | 'neutral' {
  if (status === 'SUCCESS') return 'success'
  if (status === 'WITH_WARNINGS') return 'warning'
  if (status === 'BLOCKED') return 'error'
  return 'neutral'
}

const profileHelp = [
  { term: 'Hasta 300 UIT', text: 'Registro de Ventas, Registro de Compras y Libro Diario de formato simplificado.' },
  { term: '300 a 500 UIT', text: 'Además Libro Diario y Libro Mayor.' },
  { term: '500 a 1,700 UIT', text: 'Además Libro de Inventarios y Balances.' },
  { term: 'Más de 1,700 UIT', text: 'Contabilidad completa. Inventario permanente valorizado si supera 1,500 UIT.' },
  { term: 'Régimen Especial', text: 'Solo Registro de Ventas y Registro de Compras.' },
  { term: 'Ingresos', text: 'Se usan los ingresos brutos del año anterior divididos entre la UIT vigente (Configuración › Empresa).' },
]
const pageHelp = [
  { term: 'PLE', text: 'Programa de Libros Electrónicos de SUNAT: libros en TXT separados por «|» que se validan en el PLE 5.2.' },
  { term: 'SIRE', text: 'Sistema que reemplaza al PLE para los registros de ventas y compras de los obligados.' },
]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader title="Libros electrónicos" :subtitle="`${periodName} · PLE y SIRE`" :help-items="pageHelp">
      <template v-if="activeTab === 'libros'" #actions>
        <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <BaseButton variant="outline" icon="lucide:file-archive" :disabled="!activePeriod || !selected.length" :loading="downloadZip.isPending.value" @click="runZip">
            Descargar ZIP
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:shield-check" :disabled="!activePeriod || !selected.length" :loading="generate.isPending.value" loading-text="Validando..." @click="runGenerate">
            Validar seleccionados
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <template v-if="activeTab === 'libros'">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatsCard compact title="Régimen" :value="profile?.taxRegimeLabel ?? '—'" :loading="!profile" help="Régimen de renta configurado: define qué libros son obligatorios.">
          <template #icon><AppIcon icon="lucide:scale" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Ingresos año anterior"
          :value="profile?.incomeInUit ? `${Number(profile.incomeInUit).toLocaleString('es-PE')} UIT` : 'Sin dato'"
          :subtitle="profile?.previousYearIncome ? formatMoney(Number(profile.previousYearIncome), 'PEN') : 'Configure los ingresos'"
          :loading="!profile"
          help="Ingresos brutos del año anterior ÷ UIT vigente. Sin dato se aplica el tramo mínimo."
        >
          <template #icon><AppIcon icon="lucide:trending-up" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Tramo" :value="profile?.bracket ? (PLE_BRACKET_LABELS[profile.bracket] ?? 'Sin tramo') : '—'" :loading="!profile" help="Tramo de ingresos que define los libros obligatorios.">
          <template #icon><AppIcon icon="lucide:layers" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="SIRE"
          :value="sireObligated ? 'Obligado' : 'No obligado'"
          :loading="!profile"
          help="Obligados a SIRE llevan ventas y compras en SIRE; los formatos 14.1 y 8.1 del PLE no se usan."
        >
          <template #icon><AppIcon icon="lucide:file-check-2" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseCard v-if="profile" class="block">
        <div class="mb-2 flex items-center gap-1.5">
          <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Libros obligatorios</h3>
          <HelpTooltip :items="profileHelp" width="w-96" />
        </div>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ countLabel(profile.mandatoryBookCodes.length, 'libro obligatorio', 'libros obligatorios') }} para {{ profile.taxRegimeLabel }}
          <template v-if="profile.uit"> · UIT {{ formatMoney(Number(profile.uit), 'PEN') }}</template>.
        </p>
        <ul v-if="profile.notes?.length" class="mt-2 list-inside list-disc space-y-1 text-xs text-gray-500 dark:text-gray-400">
          <li v-for="(note, i) in profile.notes" :key="i">{{ note }}</li>
        </ul>
      </BaseCard>

      <BaseAlert v-if="sireObligated" type="info" title="Ventas y compras se llevan en SIRE">
        La empresa está obligada al SIRE: los formatos 14.1 (Registro de Ventas) y 8.1 (Registro de Compras) del PLE
        están deshabilitados. Use la pestaña «SIRE ventas y compras».
      </BaseAlert>

      <BaseCard padding="none" class="block overflow-hidden">
        <DataTable :columns="bookColumns" :data="bookRows" :loading="loadingBooks" row-key="code" empty-text="Sin libros disponibles.">
          <template #toolbar>
            <div class="flex w-full flex-wrap items-center justify-between gap-2">
              <span class="text-sm text-gray-500 dark:text-gray-400">{{ countLabel(selected.length, 'seleccionado', 'seleccionados') }}</span>
              <BaseButton variant="outline" size="sm" icon="lucide:list-checks" @click="selectMandatory">Solo obligatorios</BaseButton>
            </div>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <FormCheckbox
                :model-value="selected.includes((row as BookRow).code)"
                :disabled="(row as BookRow).replaced"
                @update:model-value="toggle((row as BookRow).code, $event)"
              />
            </td>
            <td class="px-4 py-3 text-sm whitespace-normal" :class="(row as BookRow).replaced ? 'opacity-60' : ''">
              <span class="font-medium text-gray-800 dark:text-white/90">{{ pleFormatLabel((row as BookRow).code) }} · {{ (row as BookRow).name }}</span>
              <span class="block text-xs text-gray-400">{{ (row as BookRow).description }}</span>
            </td>
            <td class="px-4 py-3">
              <Badge v-if="(row as BookRow).replaced" variant="neutral">En SIRE</Badge>
              <Badge v-else :variant="(row as BookRow).mandatory ? 'primary' : 'neutral'">
                {{ (row as BookRow).mandatory ? 'Obligatorio' : 'Opcional' }}
              </Badge>
            </td>
            <td class="px-4 py-3 font-mono text-xs break-all whitespace-normal">
              {{ (row as BookRow).replaced ? 'No aplica (SIRE)' : officialName(row as BookRow) }}
            </td>
            <td class="px-4 py-3 text-sm">
              <template v-if="bookStatus(row as BookRow)">
                <Badge :variant="bookStatus(row as BookRow)!.errors ? 'error' : bookStatus(row as BookRow)!.warnings ? 'warning' : 'success'">
                  {{ bookStatus(row as BookRow)!.errors ? countLabel(bookStatus(row as BookRow)!.errors, 'error', 'errores') : bookStatus(row as BookRow)!.warnings ? 'Con advertencias' : 'Correcto' }}
                </Badge>
                <span class="ml-1 text-xs text-gray-400">{{ countLabel(bookStatus(row as BookRow)!.lines, 'línea', 'líneas') }}</span>
              </template>
              <span v-else class="text-xs text-gray-400">Sin validar</span>
            </td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown v-if="bookActions(row as BookRow).length" :items="bookActions(row as BookRow)" />
            </td>
          </template>
        </DataTable>
      </BaseCard>

      <BaseCard v-if="issues.length" padding="none" class="block overflow-hidden">
        <div class="border-b border-gray-200 px-4 py-3 dark:border-gray-800">
          <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Observaciones de la validación</h3>
          <p class="text-xs text-gray-500 dark:text-gray-400">Los errores impiden descargar; las advertencias no.</p>
        </div>
        <DataTable :columns="issueColumns" :data="issues" row-key="message" empty-text="Sin observaciones.">
          <template #row="{ row }">
            <td class="px-4 py-3">
              <Badge :variant="(row as ContabilidadPleValidationIssueDTO).severity === 'error' ? 'error' : 'warning'">
                {{ (row as ContabilidadPleValidationIssueDTO).severity === 'error' ? 'Error' : 'Advertencia' }}
              </Badge>
            </td>
            <td class="px-4 py-3 text-sm">{{ pleFormatLabel((row as ContabilidadPleValidationIssueDTO).bookCode) }}</td>
            <td class="px-4 py-3 text-right font-mono text-sm">{{ (row as ContabilidadPleValidationIssueDTO).lineNumber ?? '—' }}</td>
            <td class="px-4 py-3 text-sm whitespace-normal">
              {{ (row as ContabilidadPleValidationIssueDTO).message }}
              <span v-if="(row as ContabilidadPleValidationIssueDTO).linePreview" class="block font-mono text-xs break-all text-gray-400">
                {{ (row as ContabilidadPleValidationIssueDTO).linePreview }}
              </span>
            </td>
          </template>
        </DataTable>
      </BaseCard>
    </template>

    <template v-else-if="activeTab === 'sire'">
      <BaseAlert v-if="profile && !sireObligated" type="info">
        Según la configuración, la empresa no está obligada al SIRE: puede seguir usando los formatos 14.1 y 8.1 del PLE.
        Si ya lleva SIRE, márquelo en Configuración.
      </BaseAlert>
      <ContabilidadSirePanel
        v-if="activePeriod"
        :period-id="activePeriod.id"
        :year="activePeriod.year"
        :month="activePeriod.month"
        :ruc="ruc"
      />
    </template>

    <BaseCard v-else padding="none" class="block overflow-hidden">
      <DataTable :columns="logColumns" :data="exportLogs ?? []" :loading="loadingLogs" row-key="id" :empty-text="`Sin exportaciones en ${periodName}.`">
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDateTime((row as ContabilidadPleExportLogDTO).createdAt) }}</td>
          <td class="px-4 py-3 text-sm">{{ (row as ContabilidadPleExportLogDTO).bookCodes.map(pleFormatLabel).join(', ') }}</td>
          <td class="px-4 py-3 text-right text-sm">{{ (row as ContabilidadPleExportLogDTO).fileCount }}</td>
          <td class="px-4 py-3 text-right text-sm">
            {{ (row as ContabilidadPleExportLogDTO).errorCount }} / {{ (row as ContabilidadPleExportLogDTO).warningCount }}
          </td>
          <td class="px-4 py-3">
            <Badge :variant="logVariant((row as ContabilidadPleExportLogDTO).status)">
              {{ PLE_EXPORT_STATUS_LABELS[(row as ContabilidadPleExportLogDTO).status] ?? 'Generado' }}
            </Badge>
          </td>
        </template>
      </DataTable>
    </BaseCard>
  </div>
</template>
