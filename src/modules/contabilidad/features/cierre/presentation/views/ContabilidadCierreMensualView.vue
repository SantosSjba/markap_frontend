<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import {
  formatAmount,
  formatContabilidadDate,
  formatContabilidadDateTime,
  formatRate,
  periodName,
  queryString,
} from '../../../../presentation/utils/contabilidad-format'
import { formatPen } from '../../../asientos/domain/journal.utils'
import { useContabilidadPeriodsList } from '../../../periodos/presentation/composables/useContabilidadPeriods'
import {
  useContabilidadClosePeriod,
  useContabilidadClosingPreview,
  useContabilidadPostFxRevaluation,
} from '../composables/useContabilidadClosing'
import type { ClosePeriodResultDTO, FxRevaluationLineDTO } from '../../domain/closing.types'
import { CHECK_HELP, CHECK_STATUS_META, CIERRE_HELP, CLOSING_ENTRY_KIND_LABELS, periodStatusLabel } from '../labels'
import ContabilidadReabrirPeriodoModal from '../components/ContabilidadReabrirPeriodoModal.vue'
import { closingScopeNotice, summarizePeriodLabels } from '../../domain/closing-rules'

const { canWrite } = useApplicationAccess('contabilidad')
const route = useRoute()
const router = useRouter()
const { activePeriod, loadPeriods } = useContabilidadActivePeriod()

const year = ref(activePeriod.value?.year ?? new Date().getFullYear())
const { data: periodsData } = useContabilidadPeriodsList(year)
const periods = computed(() => periodsData.value?.periods ?? [])

const periodId = computed<string | undefined>({
  get: () => queryString(route.query.periodId) || activePeriod.value?.id,
  set: (id) => void router.replace({ query: { ...route.query, periodId: id || undefined } }),
})
const selectedPeriod = computed(() => periods.value.find((p) => p.id === periodId.value))
watch(
  () => activePeriod.value?.year,
  (y) => {
    if (y && !queryString(route.query.periodId)) year.value = y
  },
)

const yearOptions = computed(() => {
  const now = new Date().getFullYear()
  return [now - 2, now - 1, now, now + 1].map((y) => ({ value: y, label: String(y) }))
})
const periodOptions = computed(() =>
  periods.value.map((p) => ({ value: p.id, label: `${p.label || periodName(p.year, p.month)} · ${periodStatusLabel(p.status)}` })),
)

const { data: preview, isLoading, isError, error, refetch } = useContabilidadClosingPreview(periodId)
watch(
  () => preview.value?.year,
  (y) => {
    if (y && y !== year.value) year.value = y
  },
)
const isClosed = computed(() => preview.value?.periodStatus === 'CLOSED')
const scopeNotice = computed(() => (preview.value ? closingScopeNotice(preview.value) : null))
const errorsCount = computed(() => preview.value?.checklist.filter((c) => c.status === 'error').length ?? 0)
const warningsCount = computed(() => preview.value?.checklist.filter((c) => c.status === 'warning').length ?? 0)
const fx = computed(() => preview.value?.fxRevaluation ?? null)
const hasFxPending = computed(() => Boolean(fx.value?.lines.length && Number(fx.value.netDifference) !== 0))

const revalueFx = ref(false)
watch(hasFxPending, (v) => (revalueFx.value = v), { immediate: true })

const closeMutation = useContabilidadClosePeriod()
const fxMutation = useContabilidadPostFxRevaluation()
const lastResult = ref<ClosePeriodResultDTO | null>(null)
const showReopen = ref(false)

const fxColumns = [
  { key: 'account', label: 'Cuenta' },
  { key: 'foreign', label: 'Saldo en moneda', align: 'right' as const },
  { key: 'rate', label: 'TC al cierre', align: 'right' as const, help: CIERRE_HELP.rateSide },
  { key: 'book', label: 'Saldo en libros', align: 'right' as const },
  { key: 'revalued', label: 'Saldo actualizado', align: 'right' as const },
  { key: 'difference', label: 'Diferencia', align: 'right' as const, help: 'Positivo: ganancia (776). Negativo: pérdida (676).' },
]

async function confirmClose() {
  const p = preview.value
  if (!p) return
  const lines = [
    p.isAnnualClose
      ? 'Es diciembre: se generarán los asientos de cierre del ejercicio y la apertura del año siguiente.'
      : 'El mes quedará bloqueado: no se podrán registrar ni modificar asientos con fecha en él.',
  ]
  const scope = closingScopeNotice(p)
  if (scope) lines.push(scope.text)
  if (revalueFx.value) lines.push('Antes se registrará la diferencia de cambio (676/776).')
  const ok = await markapAlert.confirm({ title: `¿Cerrar ${p.label}?`, text: lines.join(' '), confirmText: 'Cerrar periodo' })
  if (!ok) return
  closeMutation.mutate(
    { periodId: p.periodId, revalueFx: revalueFx.value },
    {
      onSuccess: (result) => {
        lastResult.value = result
        void loadPeriods()
        void refetch()
      },
    },
  )
}

function postFx() {
  if (!periodId.value) return
  fxMutation.mutate(periodId.value, { onSuccess: () => void refetch() })
}

function onReopened() {
  lastResult.value = null
  void loadPeriods()
  void refetch()
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Cierre mensual" subtitle="Valide y cierre el mes contable" :help-items="CIERRE_HELP.page">
      <template #actions>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <FormSelect v-model="year" class="sm:w-[110px]" :options="yearOptions" aria-label="Año" />
          <FormSelect
            :model-value="periodId ?? ''"
            class="sm:w-[240px]"
            :options="periodOptions"
            placeholder="Elegir periodo"
            aria-label="Periodo"
            @update:model-value="(v) => (periodId = v ? String(v) : undefined)"
          />
        </div>
      </template>
    </PageHeader>

    <BaseAlert v-if="!periodId" type="info" title="Elija un periodo">
      Seleccione el mes que desea cerrar. Si el año no tiene periodos, créelos en
      <RouterLink to="/contabilidad/periodos" class="font-medium underline">Periodos contables</RouterLink>.
    </BaseAlert>

    <LoadingState v-else-if="isLoading" class="py-12" />

    <BaseCard v-else-if="isError || !preview" padding="lg" class="block space-y-3 text-center">
      <p class="text-sm text-gray-600 dark:text-gray-300">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </BaseCard>

    <template v-else>
      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatsCard compact title="Estado" :value="periodStatusLabel(preview.periodStatus)" :subtitle="preview.label" help="Abierto: acepta asientos. Cerrado: bloqueado hasta que se reabra con motivo.">
          <template #icon><AppIcon :icon="isClosed ? 'lucide:lock' : 'lucide:lock-open'" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Bloqueos" :value="String(errorsCount)" subtitle="impiden cerrar" help="Puntos del checklist en rojo: deben resolverse antes de cerrar.">
          <template #icon><AppIcon icon="lucide:x-circle" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Avisos" :value="String(warningsCount)" subtitle="conviene revisar" help="Puntos en ámbar: no impiden el cierre, pero conviene revisarlos.">
          <template #icon><AppIcon icon="lucide:alert-triangle" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Diferencia de cambio" :value="fx ? formatPen(fx.netDifference) : '—'" subtitle="neto sin registrar" :help="CIERRE_HELP.fx">
          <template #icon><AppIcon icon="lucide:arrow-left-right" :size="20" /></template>
        </StatsCard>
      </div>

      <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div class="min-w-0 space-y-6 xl:col-span-2">
          <FormSectionCard title="Checklist de cierre" :subtitle="preview.label" :help="CIERRE_HELP.checklist">
            <ul class="divide-y divide-gray-100 dark:divide-gray-800">
              <li v-for="item in preview.checklist" :key="item.id" class="flex items-start gap-3 py-3">
                <AppIcon
                  :icon="CHECK_STATUS_META[item.status].icon"
                  :size="18"
                  class="mt-0.5 shrink-0"
                  :class="{
                    'text-success-500': item.status === 'ok',
                    'text-warning-500': item.status === 'warning',
                    'text-error-500': item.status === 'error',
                  }"
                />
                <div class="min-w-0 flex-1">
                  <p class="flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-white/90">
                    {{ item.label }}
                    <HelpTooltip v-if="CHECK_HELP[item.id]" :text="CHECK_HELP[item.id]" :size="13" />
                  </p>
                  <p class="text-theme-xs text-gray-500 dark:text-gray-400">{{ item.message }}</p>
                </div>
                <Badge :variant="CHECK_STATUS_META[item.status].variant">{{ CHECK_STATUS_META[item.status].label }}</Badge>
              </li>
            </ul>
          </FormSectionCard>

          <FormSectionCard
            v-if="fx && (fx.lines.length || fx.missingRates.length)"
            title="Diferencia de cambio al cierre"
            :subtitle="`Saldos en moneda extranjera al ${formatContabilidadDate(fx.closingDate)}`"
            :help="CIERRE_HELP.fx"
          >
            <BaseAlert v-if="fx.missingRates.length" type="warning" class="mb-4">
              Falta el tipo de cambio de {{ fx.missingRates.join(', ') }}. Regístrelo en
              <RouterLink to="/contabilidad/configuracion/tipos-cambio" class="font-medium underline">Tipos de cambio</RouterLink>.
            </BaseAlert>
            <DataTable v-if="fx.lines.length" :columns="fxColumns" :data="fx.lines" row-key="accountId">
              <template #row="{ row }">
                <td class="px-4 py-3 text-sm">
                  <span class="font-mono text-xs text-brand-500">{{ (row as FxRevaluationLineDTO).accountCode }}</span>
                  <span class="block">{{ (row as FxRevaluationLineDTO).accountName }}</span>
                </td>
                <td class="px-4 py-3 text-right text-sm tabular-nums">
                  {{ (row as FxRevaluationLineDTO).currencyCode }} {{ formatAmount((row as FxRevaluationLineDTO).foreignBalance) }}
                </td>
                <td class="px-4 py-3 text-right text-sm tabular-nums">
                  {{ formatRate((row as FxRevaluationLineDTO).rate) }}
                  <span class="block text-theme-xs text-gray-400">{{ (row as FxRevaluationLineDTO).rateSideLabel }}</span>
                </td>
                <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatPen((row as FxRevaluationLineDTO).bookBalance) }}</td>
                <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatPen((row as FxRevaluationLineDTO).revaluedBalance) }}</td>
                <td
                  class="px-4 py-3 text-right text-sm font-medium tabular-nums"
                  :class="Number((row as FxRevaluationLineDTO).difference) < 0 ? 'text-error-500' : 'text-success-600'"
                >
                  {{ formatPen((row as FxRevaluationLineDTO).difference) }}
                </td>
              </template>
            </DataTable>
            <div class="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span class="text-gray-500 dark:text-gray-400">
                Ganancia {{ formatPen(fx.totalGain) }} · Pérdida {{ formatPen(fx.totalLoss) }} · Neto
                <strong class="text-gray-800 dark:text-white/90">{{ formatPen(fx.netDifference) }}</strong>
              </span>
              <BaseButton
                v-if="canWrite && !isClosed && hasFxPending"
                variant="outline"
                size="sm"
                icon="lucide:file-plus-2"
                :loading="fxMutation.isPending.value"
                @click="postFx"
              >
                Registrar ahora
              </BaseButton>
            </div>
          </FormSectionCard>

          <FormSectionCard v-if="preview.isAnnualClose" title="Cierre del ejercicio" :subtitle="`Año ${preview.year}`" :help="CIERRE_HELP.annual">
            <p class="text-sm text-gray-600 dark:text-gray-300">
              Al cerrar diciembre se generan automáticamente estos asientos. El resultado del ejercicio estimado es
              <strong class="text-gray-800 dark:text-white/90">{{ formatPen(preview.annualClosingPreview?.netIncome ?? 0) }}</strong>.
            </p>
            <ol v-if="preview.annualClosingPreview?.entries.length" class="mt-3 space-y-2">
              <li
                v-for="(e, i) in preview.annualClosingPreview.entries"
                :key="i"
                class="flex items-start gap-3 rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800"
              >
                <Badge variant="info">{{ CLOSING_ENTRY_KIND_LABELS[e.kind] ?? 'Asiento' }}</Badge>
                <span class="flex-1 text-gray-700 dark:text-gray-300">{{ e.description }}</span>
                <span class="shrink-0 text-theme-xs text-gray-400">{{ e.lineCount }} líneas</span>
              </li>
            </ol>
          </FormSectionCard>
        </div>

        <aside class="space-y-6 xl:sticky xl:top-24">
          <div class="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">{{ preview.label }}</h3>
              <Badge :variant="isClosed ? 'neutral' : 'success'">{{ periodStatusLabel(preview.periodStatus) }}</Badge>
            </div>
            <dl v-if="selectedPeriod" class="space-y-1.5 text-sm">
              <div v-if="selectedPeriod.closedAt" class="flex justify-between gap-3">
                <dt class="text-gray-500 dark:text-gray-400">Cerrado el</dt>
                <dd class="text-right text-gray-800 dark:text-white/90">{{ formatContabilidadDateTime(selectedPeriod.closedAt) }}</dd>
              </div>
              <div v-if="selectedPeriod.reopenedAt" class="flex justify-between gap-3">
                <dt class="text-gray-500 dark:text-gray-400">Reabierto el</dt>
                <dd class="text-right text-gray-800 dark:text-white/90">{{ formatContabilidadDateTime(selectedPeriod.reopenedAt) }}</dd>
              </div>
              <div v-if="selectedPeriod.reopenReason" class="text-theme-xs text-gray-500 dark:text-gray-400">
                Motivo: {{ selectedPeriod.reopenReason }}
              </div>
            </dl>

            <template v-if="!isClosed">
              <BaseAlert v-if="scopeNotice" :type="scopeNotice.type">
                <span class="inline-flex flex-wrap items-center gap-1">
                  {{ scopeNotice.text }}
                  <HelpTooltip :text="CIERRE_HELP.autoClose" :size="13" />
                </span>
              </BaseAlert>
              <FormCheckbox
                v-if="hasFxPending"
                v-model="revalueFx"
                label="Registrar diferencia de cambio al cerrar"
                :help="CIERRE_HELP.revalueFx"
              />
              <BaseButton
                v-if="canWrite"
                variant="primary"
                icon="lucide:lock"
                block
                :disabled="!preview.canClose"
                :loading="closeMutation.isPending.value"
                loading-text="Cerrando..."
                @click="confirmClose"
              >
                {{ preview.isAnnualClose ? 'Cerrar mes y ejercicio' : 'Cerrar periodo' }}
              </BaseButton>
              <p v-if="!preview.canClose" class="text-center text-theme-xs text-error-500">
                Resuelva los puntos en rojo del checklist para poder cerrar.
              </p>
            </template>
            <BaseButton v-else-if="canWrite" variant="outline" icon="lucide:lock-open" block @click="showReopen = true">
              Reabrir periodo
            </BaseButton>
          </div>

          <div v-if="lastResult" class="space-y-2 rounded-2xl border border-success-200 bg-success-50 p-5 text-sm dark:border-success-500/30 dark:bg-success-500/10">
            <p class="font-semibold text-success-700 dark:text-success-400">{{ lastResult.label }} cerrado</p>
            <p v-if="lastResult.autoClosedPeriods.length" class="text-gray-600 dark:text-gray-300">
              {{ lastResult.autoClosedPeriods.length === 1 ? 'También se cerró' : 'También se cerraron' }}: {{ summarizePeriodLabels(lastResult.autoClosedPeriods.map((a) => a.label)) }}
            </p>
            <RouterLink
              v-if="lastResult.fxRevaluation?.journalEntryId"
              :to="{ name: 'contabilidad-asiento-detalle', params: { id: lastResult.fxRevaluation.journalEntryId } }"
              class="block text-brand-500 hover:underline"
            >
              Ver asiento de diferencia de cambio
            </RouterLink>
            <RouterLink
              v-for="e in lastResult.annualClosing?.entries ?? []"
              :key="e.journalEntryId"
              :to="{ name: 'contabilidad-asiento-detalle', params: { id: e.journalEntryId } }"
              class="block text-brand-500 hover:underline"
            >
              {{ CLOSING_ENTRY_KIND_LABELS[e.entryKind] ?? 'Asiento' }} N° {{ e.entryNumber }}
            </RouterLink>
          </div>
        </aside>
      </div>
    </template>

    <ContabilidadReabrirPeriodoModal
      v-model:open="showReopen"
      :period="preview ? { id: preview.periodId, label: preview.label, month: preview.month } : null"
      @reopened="onReopened"
    />
  </div>
</template>
