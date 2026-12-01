<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { Checkbox } from '@shared/presentation/ui/checkbox'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatDateTime } from '@shared/utils/formatters'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import {
  RECONCILIATION_JUSTIFICATION_MIN_LENGTH,
  formatDocDate,
  parseAmount,
  periodEndDate,
  periodLabel,
} from '../../../../domain/document-rules'
import { RECONCILIATION_STATUS_LABELS, type ContabilidadTreasuryMovementDTO } from '../../domain/treasury.types'
import { accountAmount, isInflow } from '../../domain/treasury-rules'
import {
  useContabilidadBankAccounts,
  useContabilidadBankReconciliation,
  useContabilidadCloseReconciliation,
  useContabilidadToggleReconciledMovement,
  useContabilidadUpsertReconciliation,
} from '../composables/useContabilidadTreasury'
/**
 * Conciliación bancaria del periodo: saldo del extracto vs saldo en libros al cierre del
 * periodo, partidas en tránsito y saldo ajustado. Con diferencia ≠ 0 solo se cierra con
 * justificación.
 */

const route = useRoute()
const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))

const { data: bankData } = useContabilidadBankAccounts()
const banks = computed(() => (bankData.value?.bankAccounts ?? []).filter((b) => b.isActive))
const bankOptions = computed(() => banks.value.map((b) => ({ value: b.id, label: `${b.bankName} · ${b.accountNumber} · ${b.currency}` })))
const selectedBankId = ref(typeof route.query.bankAccountId === 'string' ? route.query.bankAccountId : '')
watch(
  banks,
  (list) => {
    if (!list.some((b) => b.id === selectedBankId.value)) selectedBankId.value = list[0]?.id ?? ''
  },
  { immediate: true },
)
watch(selectedBankId, (id) => {
  if (id && id !== route.query.bankAccountId) void router.replace({ query: { ...route.query, bankAccountId: id } })
})
const bank = computed(() => banks.value.find((b) => b.id === selectedBankId.value) ?? null)

const bankRef = computed(() => selectedBankId.value || undefined)
const periodId = computed(() => activePeriod.value?.id)
const { data, isFetching } = useContabilidadBankReconciliation(bankRef, periodId)
const rec = computed(() => data.value?.reconciliation ?? null)
const movements = computed(() => (data.value?.movements ?? []).filter((m) => m.status !== 'CANCELLED'))
const currency = computed(() => rec.value?.currency ?? bank.value?.currency ?? 'PEN')
const isClosed = computed(() => rec.value?.status === 'CLOSED')
const money = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : formatMoney(v, currency.value))
const difference = computed(() => Number(rec.value?.difference ?? 0))
const balanced = computed(() => Math.abs(difference.value) < 0.005)
const cutDate = computed(
  () => rec.value?.periodEndDate ?? (activePeriod.value ? periodEndDate(activePeriod.value.year, activePeriod.value.month) : ''),
)
const statusLabel = computed(() => (rec.value ? (data.value?.statusLabels?.[rec.value.status] ?? RECONCILIATION_STATUS_LABELS[rec.value.status] ?? rec.value.status) : 'Sin iniciar'))

// Saldo del extracto
const statement = ref({ balance: '', notes: '' })
watch(
  rec,
  (r) => {
    statement.value = { balance: r?.statementBalance ?? '', notes: r?.notes ?? '' }
  },
  { immediate: true },
)
const upsert = useContabilidadUpsertReconciliation()
const statementError = ref('')
async function saveStatement() {
  statementError.value = ''
  const v = parseAmount(statement.value.balance)
  if (!Number.isFinite(v)) {
    statementError.value = 'Ingrese el saldo del extracto.'
    return
  }
  if (!selectedBankId.value || !periodId.value) return
  try {
    await upsert.mutateAsync({ bankAccountId: selectedBankId.value, periodId: periodId.value, statementBalance: v, notes: statement.value.notes.trim() || null })
  } catch {
    void 0
  }
}

// Marcar partidas
const toggle = useContabilidadToggleReconciledMovement()
const isReconciled = (m: ContabilidadTreasuryMovementDTO) => !!m.reconciledAt && (!rec.value || !m.reconciliationId || m.reconciliationId === rec.value.id)
function onToggle(m: ContabilidadTreasuryMovementDTO, checked: boolean) {
  if (!rec.value) {
    void markapAlert.toast.warning('Guarde primero el saldo del extracto')
    return
  }
  toggle.mutate({ reconciliationId: rec.value.id, movementId: m.id, reconciled: checked })
}

const columns = [
  { key: 'check', label: 'En extracto', help: 'Marque los movimientos que aparecen en el estado de cuenta del banco. Los no marcados quedan como partidas en tránsito.' },
  { key: 'movementDate', label: 'Fecha', sortable: true, sortAccessor: (r: unknown) => (r as ContabilidadTreasuryMovementDTO).movementDate },
  { key: 'description', label: 'Glosa' },
  { key: 'amount', label: 'Importe', align: 'right' as const },
]
const asRow = (r: unknown) => r as ContabilidadTreasuryMovementDTO

// Cierre
const closeOpen = ref(false)
const justification = ref('')
const closeSubmitted = ref(false)
const close = useContabilidadCloseReconciliation()
const justificationError = computed(() =>
  closeSubmitted.value && !balanced.value && justification.value.trim().length < RECONCILIATION_JUSTIFICATION_MIN_LENGTH
    ? `Explique la diferencia (al menos ${RECONCILIATION_JUSTIFICATION_MIN_LENGTH} caracteres).`
    : '',
)
function openClose() {
  justification.value = ''
  closeSubmitted.value = false
  closeOpen.value = true
}
async function confirmClose() {
  closeSubmitted.value = true
  if (!rec.value || justificationError.value) return
  try {
    await close.mutateAsync({ id: rec.value.id, justification: balanced.value ? null : justification.value.trim() })
    closeOpen.value = false
  } catch {
    void 0
  }
}

const SOURCE_HELP =
  'Saldo de la cuenta en libros al último día del periodo. «Libro mayor»: saldo de la cuenta contable del banco; «Movimientos»: suma de los movimientos de tesorería de la cuenta.'
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Conciliación bancaria"
      :subtitle="`Extracto del banco contra los libros al cierre de ${periodName}.`"
      help="Saldo ajustado = saldo en libros − ingresos en tránsito + egresos en tránsito. La diferencia con el extracto debe ser cero; si no, solo se puede cerrar explicando el motivo."
    >
      <template #badges>
        <Badge v-if="rec" :variant="isClosed ? 'success' : 'warning'">{{ statusLabel }}</Badge>
      </template>
    </PageHeader>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <FormSelect v-model="selectedBankId" class="sm:col-span-2" :options="bankOptions" label="Cuenta bancaria" placeholder="Seleccione una cuenta" />
      <FormInput :model-value="formatDocDate(cutDate)" label="Fecha de corte" help="Último día del periodo activo: el saldo en libros se toma a esta fecha." disabled />
    </div>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo en la barra de contexto.</BaseAlert>
    <BaseAlert v-else-if="!banks.length" type="info">No hay cuentas bancarias activas.</BaseAlert>

    <template v-else-if="bank">
      <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatsCard compact title="Saldo en libros" :help="SOURCE_HELP" :value="money(rec?.bookBalance)" :subtitle="rec?.bookBalanceSource === 'LEDGER' ? 'según libro mayor' : rec ? 'según movimientos' : currency" :loading="isFetching && !data">
          <template #icon><AppIcon icon="lucide:book-open" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Saldo ajustado" help="Libros − ingresos en tránsito + egresos en tránsito: lo que debería mostrar el extracto." :value="money(rec?.adjustedBookBalance)" :subtitle="`${rec?.pendingCount ?? movements.length} partidas en tránsito`" :loading="isFetching && !data">
          <template #icon><AppIcon icon="lucide:scale" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Extracto" help="Saldo final del estado de cuenta del banco a la fecha de corte." :value="money(rec?.statementBalance)" :subtitle="rec ? `${rec.reconciledCount} partidas marcadas` : 'sin registrar'">
          <template #icon><AppIcon icon="lucide:file-text" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Diferencia" help="Extracto − saldo ajustado. Debe ser cero para cerrar sin justificación." :value="rec ? money(rec.difference) : '—'" :subtitle="rec ? (balanced ? 'conciliado' : 'por explicar') : ''">
          <template #icon><AppIcon :icon="balanced ? 'lucide:check-circle-2' : 'lucide:alert-triangle'" :size="20" :class="rec && !balanced ? 'text-warning-500' : ''" /></template>
        </StatsCard>
      </div>

      <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <BaseCard padding="none" class="block overflow-hidden xl:col-span-2">
          <div class="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
            <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Movimientos del periodo</h3>
            <p class="text-xs text-gray-500 dark:text-gray-400">Marque los que figuran en el extracto del banco.</p>
          </div>
          <DataTable :columns="columns" :data="movements" :loading="isFetching && !data" empty-text="Sin movimientos de la cuenta en el periodo." row-key="id">
            <template #row="{ row }">
              <td class="px-4 py-3">
                <Checkbox
                  :model-value="isReconciled(asRow(row))"
                  :disabled="isClosed || !canWrite || toggle.isPending.value"
                  :aria-label="`Marcar ${asRow(row).description}`"
                  @update:model-value="onToggle(asRow(row), $event === true)"
                />
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-sm">{{ formatDocDate(asRow(row).movementDate) }}</td>
              <td class="px-4 py-3 text-sm">{{ asRow(row).description }}</td>
              <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums" :class="isInflow(asRow(row).movementType) ? 'text-success-600' : 'text-error-600'">
                {{ isInflow(asRow(row).movementType) ? '+' : '−' }} {{ formatMoney(accountAmount(asRow(row)), asRow(row).currencyCode) }}
              </td>
            </template>
          </DataTable>
        </BaseCard>

        <div class="space-y-6 xl:sticky xl:top-24">
          <FormSectionCard title="Extracto bancario" :subtitle="`Saldo en ${currency} al ${formatDocDate(cutDate)}`">
            <form class="space-y-4" novalidate @submit.prevent="saveStatement">
              <FormInput
                v-model="statement.balance"
                :label="`Saldo del extracto (${currency})`"
                inputmode="decimal"
                help="Saldo final que muestra el estado de cuenta del banco a la fecha de corte, en la moneda de la cuenta."
                :disabled="isClosed || !canWrite"
                :error="statementError"
              />
              <FormTextarea v-model="statement.notes" label="Notas" :rows="2" :disabled="isClosed || !canWrite" />
              <BaseButton v-if="canWrite && !isClosed" type="submit" variant="outline" icon="lucide:save" block :loading="upsert.isPending.value">Guardar extracto</BaseButton>
            </form>
          </FormSectionCard>

          <FormSectionCard title="Resumen">
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-3">
                <dt class="flex items-center gap-1 text-gray-500">Saldo en libros <HelpTooltip :size="13" width="w-72" :text="SOURCE_HELP" /></dt>
                <dd class="tabular-nums">{{ money(rec?.bookBalance) }}</dd>
              </div>
              <div class="flex justify-between gap-3">
                <dt class="flex items-center gap-1 text-gray-500">− Ingresos en tránsito <HelpTooltip :size="13" width="w-64" text="Depósitos registrados en libros que el banco aún no muestra." /></dt>
                <dd class="tabular-nums">{{ money(rec?.pendingIn) }}</dd>
              </div>
              <div class="flex justify-between gap-3">
                <dt class="flex items-center gap-1 text-gray-500">+ Egresos en tránsito <HelpTooltip :size="13" width="w-64" text="Pagos o cheques registrados en libros que el banco aún no cobra." /></dt>
                <dd class="tabular-nums">{{ money(rec?.pendingOut) }}</dd>
              </div>
              <div class="flex justify-between gap-3 border-t border-gray-100 pt-2 font-medium dark:border-gray-800"><dt>Saldo ajustado</dt><dd class="tabular-nums">{{ money(rec?.adjustedBookBalance) }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-gray-500">Extracto</dt><dd class="tabular-nums">{{ money(rec?.statementBalance) }}</dd></div>
              <div class="flex justify-between gap-3 text-base font-semibold" :class="rec && !balanced ? 'text-warning-600' : ''"><dt>Diferencia</dt><dd class="tabular-nums">{{ rec ? money(rec.difference) : '—' }}</dd></div>
            </dl>
            <div v-if="isClosed && rec" class="mt-4 space-y-1 rounded-lg bg-gray-50 p-3 text-xs text-gray-600 dark:bg-white/3 dark:text-gray-400">
              <p>Cerrada {{ rec.closedAt ? formatDateTime(rec.closedAt) : '' }}{{ rec.closedBy ? ` por ${rec.closedBy}` : '' }}.</p>
              <p v-if="rec.closedDifference && Number(rec.closedDifference) !== 0">Diferencia al cerrar: {{ money(rec.closedDifference) }}</p>
              <p v-if="rec.justification">Justificación: {{ rec.justification }}</p>
            </div>
            <BaseButton v-else-if="canWrite && rec" variant="primary" icon="lucide:lock" block class="mt-4" @click="openClose">Cerrar conciliación</BaseButton>
          </FormSectionCard>
        </div>
      </div>
    </template>

    <BaseModal v-model="closeOpen" title="Cerrar conciliación" size="md" :persistent="close.isPending.value">
      <form id="contabilidad-close-reconciliation" class="space-y-4" novalidate @submit.prevent="confirmClose">
        <BaseAlert v-if="balanced" type="success" title="Sin diferencia">El extracto coincide con el saldo ajustado. Al cerrar ya no se podrán marcar partidas.</BaseAlert>
        <template v-else>
          <BaseAlert type="warning" :title="`Diferencia de ${rec ? money(rec.difference) : '—'}`">
            El extracto no coincide con el saldo ajustado. Para cerrar debe explicar la diferencia; quedará registrada con su nombre.
          </BaseAlert>
          <FormTextarea
            v-model="justification"
            label="Justificación"
            :help="`Motivo de la diferencia (comisiones no registradas, error del banco…). Mínimo ${RECONCILIATION_JUSTIFICATION_MIN_LENGTH} caracteres.`"
            :rows="3"
            required
            :error="justificationError"
          />
        </template>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" :disabled="close.isPending.value" @click="closeOpen = false">Volver</BaseButton>
          <BaseButton variant="primary" type="submit" form="contabilidad-close-reconciliation" icon="lucide:lock" :loading="close.isPending.value">Cerrar conciliación</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
