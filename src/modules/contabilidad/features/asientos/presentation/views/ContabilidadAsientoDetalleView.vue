<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import {
  useContabilidadDeleteJournal,
  useContabilidadJournalDetail,
  useContabilidadPostJournal,
} from '../composables/useContabilidadJournal'
import { CONTABILIDAD_JOURNAL_STATUS, type ContabilidadJournalLineDTO } from '../../domain/journal.types'
import { formatPen, journalStatusVariant } from '../../domain/journal.utils'
import { formatMoney } from '../../../../presentation/composables/useContabilidadCurrencies'
import {
  formatContabilidadDate,
  formatContabilidadDateTime,
  formatRate,
} from '../../../../presentation/utils/contabilidad-format'
import {
  ASIENTO_HELP,
  entryKindLabel,
  entryNumberLabel,
  journalStatusLabel,
  sourceRoute,
  sourceTypeLabel,
} from '../labels'
import ContabilidadAsientoReverseModal from '../components/ContabilidadAsientoReverseModal.vue'

const { canWrite, canAdmin } = useApplicationAccess('contabilidad')
const route = useRoute()
const router = useRouter()

const entryId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const { data, isLoading, isError, error, refetch } = useContabilidadJournalDetail(entryId)
const entry = computed(() => data.value?.entry)

const { mutate: deleteDraft, isPending: deleting } = useContabilidadDeleteJournal()
const { mutate: postJournal, isPending: posting } = useContabilidadPostJournal()
const showReverse = ref(false)

const isDraft = computed(() => entry.value?.status === CONTABILIDAD_JOURNAL_STATUS.DRAFT)
const isReversed = computed(() => entry.value?.status === CONTABILIDAD_JOURNAL_STATUS.REVERSED)

const CLOSING_KINDS = ['APERTURA', 'CIERRE', 'DESTINO']
/** Motivo por el que no se puede revertir a mano (null = sí se puede). */
const reverseBlockedReason = computed<string | null>(() => {
  const e = entry.value
  if (!e || e.status !== CONTABILIDAD_JOURNAL_STATUS.POSTED) return null
  if (e.entryKind === 'REVERSION' || e.reversalOfId) return 'Una reversión no se puede revertir.'
  if (e.entryKind && CLOSING_KINDS.includes(e.entryKind))
    return 'Los asientos de cierre y apertura se deshacen reabriendo el periodo.'
  if (e.sourceType || e.linkedSources?.length)
    return 'Este asiento lo generó un documento: para corregirlo anule el documento de origen.'
  return null
})
const canReverse = computed(
  () => entry.value?.status === CONTABILIDAD_JOURNAL_STATUS.POSTED && !reverseBlockedReason.value,
)

/** Asiento de reversión de este (el detalle lo trae del backend). */
const reversalEntry = computed(() => {
  const e = entry.value
  if (!e?.reversedById) return null
  return {
    id: e.reversedById,
    label: e.reversedByNumber ? `N° ${e.reversedByNumber}` : 'de reversión',
    date: e.reversedByDate ?? null,
  }
})

const source = computed(() => {
  const e = entry.value
  if (!e?.sourceType) return null
  return {
    label: sourceTypeLabel(e.sourceType, data.value?.sourceTypeLabels),
    to: sourceRoute(e.sourceType, e.sourceId),
  }
})

const columns = [
  { key: 'account', label: 'Cuenta', help: ASIENTO_HELP.account },
  { key: 'costCenter', label: 'Centro de costo', help: ASIENTO_HELP.costCenter },
  { key: 'auxiliary', label: 'Tercero', help: ASIENTO_HELP.auxiliary },
  { key: 'debit', label: 'Debe', align: 'right' as const },
  { key: 'credit', label: 'Haber', align: 'right' as const },
]

function foreignInfo(line: ContabilidadJournalLineDTO) {
  if (!line.foreignCurrency || !line.foreignAmount) return null
  return `${formatMoney(line.foreignAmount, line.foreignCurrency)}${line.exchangeRate ? ` · TC ${formatRate(line.exchangeRate)}` : ''}`
}

function printEntry() {
  window.print()
}

function goBack() {
  void router.push({ name: 'contabilidad-asientos-libro-diario' })
}

async function confirmDelete() {
  if (!entry.value) return
  const ok = await markapAlert.confirmDanger({
    title: 'Eliminar borrador',
    text: '¿Eliminar este borrador? Esta acción no se puede deshacer.',
    confirmText: 'Eliminar',
  })
  if (!ok) return
  deleteDraft(entry.value.id, { onSuccess: goBack })
}

async function confirmPost() {
  if (!entry.value) return
  const ok = await markapAlert.confirm({
    title: 'Publicar asiento',
    text: 'Se le asignará el siguiente número del libro diario y ya no podrá editarse.',
    confirmText: 'Publicar',
  })
  if (!ok) return
  postJournal(entry.value.id, { onSuccess: () => void refetch() })
}

function onReversed(reversal: { id: string }) {
  void refetch()
  void router.push({ name: 'contabilidad-asiento-detalle', params: { id: reversal.id } })
}
</script>

<template>
  <div class="space-y-6 print:max-w-none">
    <div class="print:hidden">
      <PageHeader
        :title="entry ? `Asiento ${entryNumberLabel(entry)}` : 'Detalle de asiento'"
        :subtitle="entry ? `${entryKindLabel(entry.entryKind, data?.entryKindLabels)} · ${formatContabilidadDate(entry.entryDate)}` : undefined"
        :help-items="ASIENTO_HELP.page"
        back
        @back="goBack"
      >
        <template v-if="entry" #badges>
          <Badge :variant="journalStatusVariant(entry.status)">{{ journalStatusLabel(entry.status, data?.statusLabels) }}</Badge>
        </template>
        <template v-if="entry" #actions>
          <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <BaseButton variant="outline" icon="lucide:printer" @click="printEntry">Imprimir</BaseButton>
            <BaseButton
              v-if="isDraft && canWrite"
              variant="outline"
              icon="lucide:pencil"
              :to="{ name: 'contabilidad-asiento-editar', params: { id: entry.id } }"
            >
              Editar
            </BaseButton>
            <BaseButton v-if="isDraft && canAdmin" variant="danger" icon="lucide:trash-2" :loading="deleting" @click="confirmDelete">
              Eliminar
            </BaseButton>
            <BaseButton v-if="isDraft && canWrite" variant="primary" icon="lucide:check" :loading="posting" @click="confirmPost">
              Publicar
            </BaseButton>
            <BaseButton v-if="canReverse && canWrite" variant="danger" icon="lucide:undo-2" @click="showReverse = true">
              Revertir
            </BaseButton>
          </div>
        </template>
      </PageHeader>
    </div>

    <LoadingState v-if="isLoading" class="py-12 print:hidden" />

    <BaseCard v-else-if="isError || !entry" padding="lg" class="block space-y-3 text-center print:hidden">
      <p class="text-sm text-gray-600 dark:text-gray-300">{{ getApiErrorMessage(error, 'No se encontró el asiento') }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </BaseCard>

    <template v-else>
      <BaseAlert v-if="reverseBlockedReason" type="info" class="print:hidden">{{ reverseBlockedReason }}</BaseAlert>

      <FormSectionCard title="Datos del asiento" :subtitle="entry.description">
        <dl class="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">Número <HelpTooltip :text="ASIENTO_HELP.number" :size="13" /></dt>
            <dd class="font-medium text-gray-800 dark:text-white/90">{{ entryNumberLabel(entry) }}</dd>
          </div>
          <div>
            <dt class="text-gray-500 dark:text-gray-400">Fecha</dt>
            <dd class="font-medium text-gray-800 dark:text-white/90">{{ formatContabilidadDate(entry.entryDate) }}</dd>
          </div>
          <div>
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">Clase <HelpTooltip :text="ASIENTO_HELP.entryKind" :size="13" /></dt>
            <dd class="font-medium text-gray-800 dark:text-white/90">{{ entryKindLabel(entry.entryKind, data?.entryKindLabels) }}</dd>
          </div>
          <div>
            <dt class="text-gray-500 dark:text-gray-400">Publicado</dt>
            <dd class="font-medium text-gray-800 dark:text-white/90">{{ formatContabilidadDateTime(entry.postedAt) }}</dd>
          </div>
          <div class="sm:col-span-2">
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">Origen <HelpTooltip :text="ASIENTO_HELP.source" :size="13" /></dt>
            <dd class="font-medium text-gray-800 dark:text-white/90">
              <RouterLink v-if="source?.to" :to="source.to" class="text-brand-500 hover:underline dark:text-brand-400">
                {{ source.label }}
              </RouterLink>
              <span v-else>{{ source?.label ?? 'Registro manual' }}</span>
            </dd>
          </div>
          <div v-if="entry.reversalOfId" class="sm:col-span-2">
            <dt class="text-gray-500 dark:text-gray-400">Revierte a</dt>
            <dd>
              <RouterLink
                :to="{ name: 'contabilidad-asiento-detalle', params: { id: entry.reversalOfId } }"
                class="font-medium text-brand-500 hover:underline dark:text-brand-400"
              >
                {{ entry.reversalOfNumber ? `Asiento N° ${entry.reversalOfNumber}` : 'Ver asiento original' }}
              </RouterLink>
            </dd>
          </div>
          <div v-if="isReversed" class="sm:col-span-2">
            <dt class="text-gray-500 dark:text-gray-400">Revertido por</dt>
            <dd>
              <RouterLink
                v-if="reversalEntry"
                :to="{ name: 'contabilidad-asiento-detalle', params: { id: reversalEntry.id } }"
                class="font-medium text-brand-500 hover:underline dark:text-brand-400"
              >
                Asiento {{ reversalEntry.label }}<template v-if="reversalEntry.date"> del {{ formatContabilidadDate(reversalEntry.date) }}</template>
              </RouterLink>
              <span v-else class="text-gray-500 dark:text-gray-400">Asiento de reversión</span>
            </dd>
          </div>
        </dl>
      </FormSectionCard>

      <BaseCard padding="none" class="block overflow-hidden print:border print:border-gray-300">
        <DataTable :columns="columns" :data="entry.lines" row-key="id" empty-text="El asiento no tiene líneas.">
          <template #row="{ row }">
            <td class="px-4 py-3">
              <span class="font-mono text-xs text-brand-500 dark:text-brand-400">{{ (row as ContabilidadJournalLineDTO).accountCode }}</span>
              <span class="block text-sm text-gray-800 dark:text-white/90">{{ (row as ContabilidadJournalLineDTO).accountName }}</span>
              <span v-if="(row as ContabilidadJournalLineDTO).description" class="mt-0.5 block text-xs text-gray-400 dark:text-gray-500">
                {{ (row as ContabilidadJournalLineDTO).description }}
              </span>
            </td>
            <td class="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
              {{ (row as ContabilidadJournalLineDTO).costCenterName
                ? `${(row as ContabilidadJournalLineDTO).costCenterCode} — ${(row as ContabilidadJournalLineDTO).costCenterName}`
                : '—' }}
            </td>
            <td class="px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
              <template v-if="(row as ContabilidadJournalLineDTO).auxiliaryRuc || (row as ContabilidadJournalLineDTO).auxiliaryDoc">
                <div v-if="(row as ContabilidadJournalLineDTO).auxiliaryRuc">RUC {{ (row as ContabilidadJournalLineDTO).auxiliaryRuc }}</div>
                <div v-if="(row as ContabilidadJournalLineDTO).auxiliaryDoc">Doc. {{ (row as ContabilidadJournalLineDTO).auxiliaryDoc }}</div>
              </template>
              <span v-else>—</span>
            </td>
            <td class="px-4 py-3 text-right tabular-nums">
              {{ Number((row as ContabilidadJournalLineDTO).debit) > 0 ? formatPen((row as ContabilidadJournalLineDTO).debit) : '—' }}
              <div v-if="Number((row as ContabilidadJournalLineDTO).debit) > 0 && foreignInfo(row as ContabilidadJournalLineDTO)" class="mt-0.5 text-[11px] text-gray-400">
                {{ foreignInfo(row as ContabilidadJournalLineDTO) }}
              </div>
            </td>
            <td class="px-4 py-3 text-right tabular-nums">
              {{ Number((row as ContabilidadJournalLineDTO).credit) > 0 ? formatPen((row as ContabilidadJournalLineDTO).credit) : '—' }}
              <div v-if="Number((row as ContabilidadJournalLineDTO).credit) > 0 && foreignInfo(row as ContabilidadJournalLineDTO)" class="mt-0.5 text-[11px] text-gray-400">
                {{ foreignInfo(row as ContabilidadJournalLineDTO) }}
              </div>
            </td>
          </template>
          <template #footer>
            <tr class="bg-gray-50 dark:bg-gray-800">
              <td colspan="3" class="px-4 py-3 text-right font-medium text-gray-500 dark:text-gray-400">Totales</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums">{{ formatPen(entry.totalDebit) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums">{{ formatPen(entry.totalCredit) }}</td>
            </tr>
          </template>
        </DataTable>
      </BaseCard>
    </template>

    <ContabilidadAsientoReverseModal v-if="entry" v-model:open="showReverse" :entry="entry" @reversed="onReversed" />
  </div>
</template>

<style>
@media print {
  body * {
    visibility: hidden;
  }
  .print\:max-w-none,
  .print\:max-w-none * {
    visibility: visible;
  }
  .print\:max-w-none {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
  }
}
</style>
