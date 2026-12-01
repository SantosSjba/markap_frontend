<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useService } from '@shared/presentation/di/services'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatDateTime } from '@shared/utils/formatters'
import { formatMoney } from '@shared/utils/money'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatPeriodName, toAmount } from '../../../tributos/domain/taxes.rules'
import { useContabilidadTaxDashboard } from '../../../tributos/presentation/composables/useContabilidadTaxes'
import { useContabilidadIncomeTaxDetail } from '../../../tributos/presentation/composables/useContabilidadIncomeTax'
import { contabilidadSolRepositoryKey } from '../../application/ports/contabilidad-sol.port'
import { solStatusLabel, solStatusVariant } from '../../domain/sol.rules'
import type { ContabilidadSunatDeclarationLogDTO, Pdt621Package } from '../../domain/sol.types'
import {
  useContabilidadMarkPdt621Manual,
  useContabilidadPreparePdt621,
  useContabilidadSolCredentials,
  useContabilidadSolDeclarations,
  useContabilidadSubmitPdt621,
} from '../composables/useContabilidadSol'
import ContabilidadSolCredentialsForm from '../components/ContabilidadSolCredentialsForm.vue'
import ContabilidadPdt621PackageSummary from '../components/ContabilidadPdt621PackageSummary.vue'

const route = useRoute()
const router = useRouter()
const { canWrite, canAdmin, filterActions } = useApplicationAccess('contabilidad')
const solRepository = useService(contabilidadSolRepositoryKey)
const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)

const tabs = [
  { id: 'pdt621', label: 'PDT 621', icon: 'lucide:file-spreadsheet' },
  { id: 'historial', label: 'Historial', icon: 'lucide:history' },
  { id: 'credenciales', label: 'Credenciales SOL', icon: 'lucide:key-round' },
] as const
type SolTab = (typeof tabs)[number]['id']
const activeTab = computed<SolTab>({
  get() {
    const tab = route.query.tab
    return tabs.some((t) => t.id === tab) ? (tab as SolTab) : 'pdt621'
  },
  set(tab) {
    void router.replace({ query: { ...route.query, tab } })
  },
})

const { data: credData } = useContabilidadSolCredentials()
const credentials = computed(() => credData.value?.credentials ?? null)
const manualInstructions = computed(() => credData.value?.manualInstructions ?? [])

const historyParams = computed(() => ({ declarationType: 'PDT_621' }))
const { data: historyData, isLoading: loadingHistory } = useContabilidadSolDeclarations(historyParams)
const periodParams = computed(() => ({ periodId: periodId.value, declarationType: 'PDT_621' }))
const { data: periodData } = useContabilidadSolDeclarations(periodParams)
const latest = computed(() => periodData.value?.latest ?? null)

const { data: dashboard } = useContabilidadTaxDashboard(periodId)
const { data: incomeTax } = useContabilidadIncomeTaxDetail(periodId)

const prepare = useContabilidadPreparePdt621()
const submit = useContabilidadSubmitPdt621()
const markManual = useContabilidadMarkPdt621Manual()
const prepared = ref<{ logId: string; pkg: Pdt621Package } | null>(null)
const currentLogId = computed(() => prepared.value?.logId ?? latest.value?.id ?? null)

const pen = (v: string | number | null | undefined) => formatMoney(toAmount(v), 'PEN')

async function onPrepare() {
  if (!periodId.value) return
  try {
    const res = await prepare.mutateAsync(periodId.value)
    prepared.value = { logId: res.logId, pkg: res.package }
    void markapAlert.toast.success('Paquete PDT 621 preparado')
  } catch {
    void 0
  }
}
function onMarkManual() {
  if (!currentLogId.value || !periodId.value) return
  markManual.mutate({ logId: currentLogId.value, periodId: periodId.value })
}
async function onSimulate() {
  if (!currentLogId.value || !periodId.value) return
  const ok = await markapAlert.confirm({
    title: '¿Simular el envío?',
    text: 'Se registra un envío de prueba con estado «Simulado». No se presenta nada a SUNAT: la declaración real debe hacerla en SOL.',
    confirmText: 'Simular',
  })
  if (!ok) return
  submit.mutate({ logId: currentLogId.value, periodId: periodId.value })
}
async function downloadPackage(logId: string) {
  try {
    await solRepository.downloadPackage(logId)
  } catch (e) {
    void markapAlert.toast.error('No se pudo descargar el paquete', getApiErrorMessage(e))
  }
}

const historyColumns: DataTableColumn[] = [
  { key: 'period', label: 'Periodo' },
  { key: 'createdAt', label: 'Preparado' },
  { key: 'status', label: 'Estado', help: '«Simulado»: envío de prueba, no presentado a SUNAT. «Pendiente de carga manual»: falta transcribirlo en SOL.' },
  { key: 'message', label: 'Detalle' },
  { key: 'actions', label: '', align: 'right' },
]
function historyActions(row: ContabilidadSunatDeclarationLogDTO): ActionItem[] {
  return filterActions([
    { label: 'Descargar paquete', icon: 'lucide:download', onClick: () => void downloadPackage(row.id) },
  ])
}

const pageHelp = [
  { term: 'PDT 621', text: 'Declaración mensual de IGV y pago a cuenta de renta (Formulario Virtual 621).' },
  { term: 'Paquete', text: 'Resumen con los montos y casillas referenciales para transcribir en SUNAT Operaciones en Línea.' },
  { term: 'Simulado', text: 'Registro de prueba. MARKAP no presenta declaraciones a SUNAT.' },
]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader title="Declaraciones SUNAT" :subtitle="`${periodName} · PDT 621 de IGV y renta`" :help-items="pageHelp" />

    <BaseAlert type="warning" title="No se envía nada a SUNAT">
      MARKAP prepara el paquete del PDT 621 y puede simular el envío, pero no presenta declaraciones. Transcriba los
      montos al Formulario Virtual 621 en SUNAT Operaciones en Línea y guarde la constancia.
    </BaseAlert>

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <template v-if="activeTab === 'pdt621'">
      <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>
      <template v-else>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatsCard compact title="IGV a pagar" :value="pen(dashboard?.summary?.balanceToPay)" :loading="!dashboard" help="IGV + IPM a pagar luego de saldo a favor, percepciones y retenciones sufridas.">
            <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
          </StatsCard>
          <StatsCard compact title="Saldo a favor" :value="pen(dashboard?.summary?.balanceInFavor)" :loading="!dashboard" help="Crédito fiscal no usado que pasa al mes siguiente.">
            <template #icon><AppIcon icon="lucide:piggy-bank" :size="20" /></template>
          </StatsCard>
          <StatsCard compact title="Pago a cuenta renta" :value="pen(incomeTax?.advancePayment?.amount)" :subtitle="incomeTax?.advancePayment?.methodLabel" :loading="!incomeTax" help="Calculado según el régimen sobre los ingresos netos del mes (casilla 301).">
            <template #icon><AppIcon icon="lucide:calendar-check" :size="20" /></template>
          </StatsCard>
          <StatsCard compact title="Estado" :value="latest ? solStatusLabel(latest.status) : 'Sin preparar'" help="Último paquete del periodo. «Simulado» nunca significa presentado a SUNAT.">
            <template #icon><AppIcon icon="lucide:file-check" :size="20" /></template>
          </StatsCard>
        </div>

        <BaseCard class="block">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <span class="text-gray-600 dark:text-gray-300">Paquete de {{ periodName }}:</span>
              <Badge v-if="latest" :variant="solStatusVariant(latest.status)">{{ solStatusLabel(latest.status) }}</Badge>
              <span v-else class="text-gray-400">sin preparar</span>
            </div>
            <div v-if="canWrite" class="flex flex-col gap-2 sm:flex-row">
              <BaseButton v-if="currentLogId" variant="outline" icon="lucide:download" @click="downloadPackage(currentLogId)">Descargar</BaseButton>
              <BaseButton v-if="currentLogId" variant="outline" icon="lucide:flask-conical" :loading="submit.isPending.value" @click="onSimulate">
                Simular envío
              </BaseButton>
              <BaseButton v-if="currentLogId" variant="outline" icon="lucide:clipboard-check" :loading="markManual.isPending.value" @click="onMarkManual">
                Marcar para carga manual
              </BaseButton>
              <BaseButton variant="primary" icon="lucide:package" :loading="prepare.isPending.value" loading-text="Preparando..." @click="onPrepare">
                {{ currentLogId ? 'Volver a preparar' : 'Preparar paquete' }}
              </BaseButton>
            </div>
          </div>
        </BaseCard>

        <ContabilidadPdt621PackageSummary v-if="prepared" :pkg="prepared.pkg" />
        <BaseAlert v-else-if="latest" type="info">
          Prepare el paquete de nuevo para ver el detalle de casillas, o descárguelo.
        </BaseAlert>

        <BaseCard v-if="manualInstructions.length" class="block">
          <h3 class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Cómo declarar en SOL</h3>
          <ol class="list-inside list-decimal space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li v-for="(step, i) in manualInstructions" :key="i">{{ step }}</li>
          </ol>
        </BaseCard>
      </template>
    </template>

    <BaseCard v-else-if="activeTab === 'historial'" padding="none" class="block overflow-hidden">
      <DataTable :columns="historyColumns" :data="historyData?.logs ?? []" :loading="loadingHistory" row-key="id" empty-text="Sin paquetes preparados.">
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm whitespace-nowrap">
            {{ formatPeriodName((row as ContabilidadSunatDeclarationLogDTO).periodYear, (row as ContabilidadSunatDeclarationLogDTO).periodMonth) }}
          </td>
          <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDateTime((row as ContabilidadSunatDeclarationLogDTO).createdAt) }}</td>
          <td class="px-4 py-3">
            <Badge :variant="solStatusVariant((row as ContabilidadSunatDeclarationLogDTO).status)">
              {{ solStatusLabel((row as ContabilidadSunatDeclarationLogDTO).status) }}
            </Badge>
          </td>
          <td class="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{{ (row as ContabilidadSunatDeclarationLogDTO).sunatResponseMessage ?? '—' }}</td>
          <td class="px-4 py-3 text-right">
            <ActionsDropdown :items="historyActions(row as ContabilidadSunatDeclarationLogDTO)" />
          </td>
        </template>
      </DataTable>
    </BaseCard>

    <ContabilidadSolCredentialsForm v-else :credentials="credentials" :can-admin="canAdmin" />
  </div>
</template>
