<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import { formatMoney } from '../../domain/currency'
import { formatDocDate, sumBy } from '../../domain/document-rules'
import type { DocumentJournalLineDTO } from '../../domain/document.types'
import { useDocumentJournalEntry } from '../composables/useContabilidadDocumentSupport'
/** Pestaña «Asiento» de un documento: líneas del asiento automático (solo lectura). */

const props = defineProps<{ journalEntryId: string | null; emptyText?: string }>()
const router = useRouter()
const id = computed(() => props.journalEntryId ?? '')
const { data: entry, isLoading, isError } = useDocumentJournalEntry(id)

const columns = [
  { key: 'account', label: 'Cuenta', help: 'Cuenta del plan contable (PCGE) afectada por el documento.' },
  { key: 'description', label: 'Glosa' },
  { key: 'debit', label: 'Debe', align: 'right' as const },
  { key: 'credit', label: 'Haber', align: 'right' as const },
]
const lines = computed(() => entry.value?.lines ?? [])
const totalDebit = computed(() => sumBy(lines.value, (l) => Number(l.debit)))
const totalCredit = computed(() => sumBy(lines.value, (l) => Number(l.credit)))
const asLine = (r: unknown) => r as DocumentJournalLineDTO
const amount = (v: string) => (Number(v) ? formatMoney(v, 'PEN') : '')

function openEntry() {
  if (props.journalEntryId) void router.push({ name: 'contabilidad-asiento-detalle', params: { id: props.journalEntryId } })
}
</script>

<template>
  <BaseCard v-if="!journalEntryId" class="block">
    <div class="flex flex-col items-center gap-2 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
      <AppIcon icon="lucide:book-open" :size="26" class="text-gray-400" />
      {{ emptyText ?? 'Este documento no tiene asiento.' }}
    </div>
  </BaseCard>
  <BaseCard v-else padding="none" class="block overflow-hidden">
    <div class="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
      <div>
        <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">
          Asiento {{ entry?.entryNumber ? `N.° ${entry.entryNumber}` : '' }}
        </h3>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          {{ entry ? `${formatDocDate(entry.entryDate)} · ${entry.description}` : isError ? 'No se pudo cargar el asiento.' : 'Cargando…' }}
        </p>
      </div>
      <BaseButton variant="outline" size="sm" icon="lucide:external-link" class="w-full sm:w-auto" @click="openEntry">Ver asiento completo</BaseButton>
    </div>
    <DataTable :columns="columns" :data="lines" :loading="isLoading" empty-text="Sin líneas." row-key="id">
      <template #row="{ row }">
        <td class="px-4 py-2.5 text-sm">
          <span class="font-mono text-xs text-gray-500">{{ asLine(row).accountCode }}</span>
          <span class="ml-2">{{ asLine(row).accountName }}</span>
        </td>
        <td class="px-4 py-2.5 text-sm text-gray-600 dark:text-gray-400">{{ asLine(row).description ?? '' }}</td>
        <td class="whitespace-nowrap px-4 py-2.5 text-right text-sm tabular-nums">{{ amount(asLine(row).debit) }}</td>
        <td class="whitespace-nowrap px-4 py-2.5 text-right text-sm tabular-nums">{{ amount(asLine(row).credit) }}</td>
      </template>
      <template #footer>
        <tr class="font-semibold">
          <td class="px-4 py-2.5 text-sm" colspan="2">Totales</td>
          <td class="whitespace-nowrap px-4 py-2.5 text-right text-sm tabular-nums">{{ formatMoney(totalDebit, 'PEN') }}</td>
          <td class="whitespace-nowrap px-4 py-2.5 text-right text-sm tabular-nums">{{ formatMoney(totalCredit, 'PEN') }}</td>
        </tr>
      </template>
    </DataTable>
  </BaseCard>
</template>
