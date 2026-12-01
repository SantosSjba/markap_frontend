<script lang="ts">
export interface StatementTableRow {
  key: string
  label: string
  /** Código de cuenta (se muestra delante del nombre) */
  code?: string
  amount: string | null
  priorAmount?: string | null
  /** line: cuenta o rubro · subtotal / total: fila resaltada · heading: título de grupo sin monto */
  kind?: 'line' | 'subtotal' | 'total' | 'heading'
  /** Sangría (0, 1, 2) */
  indent?: number
  /** Ayuda «?» de la fila */
  help?: string
}
</script>

<script setup lang="ts">
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import HelpTooltip, { type HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'
import { formatStatementAmount, isNegativeAmount } from '../../domain/report-format'
/**
 * Tabla de un estado financiero (balance, resultados, flujo): concepto + monto actual
 * (+ comparativo). En móvil la tabla se desplaza en horizontal dentro de la tarjeta con la
 * columna del concepto fija; los encabezados de periodo se parten en dos líneas en vez de cortarse.
 * Montos en soles con separador de miles; negativos entre paréntesis.
 */
withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    help?: string
    helpItems?: HelpTooltipItem[]
    rows: StatementTableRow[]
    showPrior?: boolean
    currentLabel: string
    priorLabel?: string
    conceptLabel?: string
    emptyText?: string
  }>(),
  {
    subtitle: undefined,
    help: undefined,
    helpItems: () => [],
    showPrior: false,
    priorLabel: 'Comparativo',
    conceptLabel: 'Concepto',
    emptyText: 'Sin saldos en el periodo.',
  },
)

const indentClass = ['', 'pl-6 sm:pl-8', 'pl-9 sm:pl-12']

function rowClass(kind: StatementTableRow['kind']) {
  if (kind === 'total') return 'bg-gray-100 font-semibold text-gray-900 dark:bg-gray-800 dark:text-white'
  if (kind === 'subtotal') return 'bg-gray-50 font-semibold text-gray-800 dark:bg-gray-900 dark:text-white/90'
  if (kind === 'heading') return 'text-theme-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400'
  return 'text-gray-700 dark:text-gray-300'
}
function stickyBg(kind: StatementTableRow['kind']) {
  if (kind === 'total') return 'bg-gray-100 dark:bg-gray-800'
  if (kind === 'subtotal') return 'bg-gray-50 dark:bg-gray-900'
  return 'bg-white dark:bg-gray-dark'
}
function amountClass(row: StatementTableRow, value: string | null | undefined) {
  return isNegativeAmount(value) && row.kind !== 'line' ? 'text-error-600 dark:text-error-400' : ''
}
</script>

<template>
  <FormSectionCard :title="title" :subtitle="subtitle" :help="help" :help-items="helpItems">
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    <div class="-m-4 sm:-m-6">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[22rem] text-sm">
          <thead>
            <tr class="border-b border-gray-200 text-theme-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
              <th
                class="sticky left-0 z-10 bg-white px-4 py-3 text-left font-medium sm:px-6 dark:bg-gray-dark"
                scope="col"
              >
                {{ conceptLabel }}
              </th>
              <th v-if="showPrior" class="min-w-[7.5rem] px-4 py-3 text-right font-medium whitespace-normal" scope="col">
                {{ priorLabel }}
              </th>
              <th class="min-w-[7.5rem] px-4 py-3 text-right font-medium whitespace-normal sm:pr-6" scope="col">
                {{ currentLabel }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!rows.length">
              <td :colspan="showPrior ? 3 : 2" class="px-4 py-8 text-center text-gray-400 sm:px-6 dark:text-gray-500">
                {{ emptyText }}
              </td>
            </tr>
            <tr
              v-for="row in rows"
              :key="row.key"
              :class="['border-b border-gray-100 last:border-0 dark:border-gray-800', rowClass(row.kind)]"
            >
              <th
                scope="row"
                :class="[
                  'sticky left-0 z-10 max-w-[13rem] px-4 py-2.5 text-left font-[inherit] whitespace-normal sm:max-w-none sm:px-6',
                  stickyBg(row.kind),
                  indentClass[row.indent ?? 0],
                ]"
                :colspan="row.kind === 'heading' ? (showPrior ? 3 : 2) : undefined"
              >
                <span class="inline-flex items-start gap-1.5">
                  <span>
                    <span v-if="row.code" class="mr-1.5 text-gray-400 tabular-nums dark:text-gray-500">{{ row.code }}</span>
                    {{ row.label }}
                  </span>
                  <HelpTooltip v-if="row.help" :title="row.label" :text="row.help" :size="13" width="w-72" align="start" />
                </span>
              </th>
              <template v-if="row.kind !== 'heading'">
                <td
                  v-if="showPrior"
                  :class="['px-4 py-2.5 text-right whitespace-nowrap tabular-nums text-gray-500 dark:text-gray-400', amountClass(row, row.priorAmount)]"
                >
                  {{ formatStatementAmount(row.priorAmount) }}
                </td>
                <td :class="['px-4 py-2.5 text-right whitespace-nowrap tabular-nums sm:pr-6', amountClass(row, row.amount)]">
                  {{ formatStatementAmount(row.amount) }}
                </td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <slot name="footer" />
  </FormSectionCard>
</template>
