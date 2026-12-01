<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { toCalendarDateString } from '@shared/utils/formatters'
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { produccionPurchasesRepositoryKey } from '../../../compras/application/ports/purchases.port'
import { produccionPurchasesKeys } from '../../../compras/presentation/composables/useProduccionPurchases'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import {
  canRegisterWork,
  expenseAmountBase,
  expenseRateError,
  parseQty,
  WORK_DISABLED_HINT,
} from '../../domain/work-order-rules'
import type { ProduccionWorkOrderDetail, ProduccionWorkOrderExpense } from '../../domain/work-orders.types'
import { formatDate, toDateInput } from '../labels'
/**
 * Pestaña Gastos: tercerizados (tapicería, vidrio, laqueado) y fletes de la OT, cada uno en su moneda
 * con su equivalente en moneda base. Moneda distinta a la base exige tipo de cambio. Solo en proceso.
 */

const props = defineProps<{ workOrder: ProduccionWorkOrderDetail; canWrite: boolean }>()
const { format, baseCurrency } = useProduccionMoney()
const { options: currencyOptions } = useCurrencyCatalog()
const m = useWorkOrderMutations()

const wo = computed(() => props.workOrder)
const canLog = computed(() => canRegisterWork(wo.value.status))
const editable = computed(() => props.canWrite && canLog.value)
const expenses = computed(() => [...wo.value.expenses].sort((a, b) => b.incurredAt.localeCompare(a.incurredAt)))
const totalBase = computed(() => Math.round(expenses.value.reduce((s, e) => s + e.amountBase, 0) * 100) / 100)

const open = ref(false)
const purchasesRepo = useService(produccionPurchasesRepositoryKey)
const { data: suppliers, isPending: loadingSuppliers } = useQuery({
  queryKey: [...produccionPurchasesKeys.all, 'work-order-expense-suppliers'],
  queryFn: () => fetchAllPages((page, limit) => purchasesRepo.listSuppliers({ page, limit, isActive: true }), 100),
  enabled: open,
  staleTime: 60_000,
})
const supplierOptions = computed(() => [
  { value: '', label: 'Sin proveedor' },
  ...(suppliers.value ?? []).map((s) => ({ value: s.id, label: s.companyName, description: s.ruc })),
])

const editing = ref<ProduccionWorkOrderExpense | null>(null)
const form = reactive({ description: '', amount: '', currency: 'PEN' as string, exchangeRate: '', incurredAt: '', supplierId: '' })
const submitted = ref(false)

function openExpense(e: ProduccionWorkOrderExpense | null) {
  editing.value = e
  form.description = e?.description ?? ''
  form.amount = e ? String(e.amount) : ''
  form.currency = e?.currency ?? baseCurrency.value
  form.exchangeRate = e?.exchangeRate != null ? String(e.exchangeRate) : ''
  form.incurredAt = e ? toDateInput(e.incurredAt) : toCalendarDateString()
  form.supplierId = e?.supplierId ?? ''
  submitted.value = false
  open.value = true
}

const isForeign = computed(() => form.currency !== baseCurrency.value)
const amount = computed(() => parseQty(form.amount))
const rate = computed(() => parseQty(form.exchangeRate))
const preview = computed(() =>
  amount.value != null ? expenseAmountBase(amount.value, form.currency, baseCurrency.value, rate.value) : null,
)
const errors = computed(() => ({
  description: form.description.trim() ? '' : 'Ingrese la descripción',
  amount: amount.value != null && amount.value > 0 ? '' : 'Ingrese un monto mayor a 0',
  exchangeRate: expenseRateError(form.currency, baseCurrency.value, form.exchangeRate),
  incurredAt: form.incurredAt ? '' : 'Ingrese la fecha',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function save() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  try {
    await m.saveExpense.mutateAsync({
      id: wo.value.id,
      expenseId: editing.value?.id ?? null,
      payload: {
        description: form.description.trim(),
        amount: Math.round(amount.value! * 100) / 100,
        currency: form.currency as CurrencyCode,
        exchangeRate: isForeign.value ? rate.value : null,
        incurredAt: form.incurredAt,
        supplierId: form.supplierId || null,
      },
    })
    open.value = false
  } catch {
    void 0
  }
}

async function remove(e: ProduccionWorkOrderExpense) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Quitar gasto?',
    text: `${e.description} · ${format(e.amount, e.currency)}`,
    confirmText: 'Quitar',
  })
  if (!ok) return
  try {
    await m.deleteExpense.mutateAsync({ id: wo.value.id, expenseId: e.id })
  } catch {
    void 0
  }
}

const th = 'whitespace-nowrap px-4 py-2.5 text-left text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400'
const td = 'px-4 py-2.5 text-sm'
</script>

<template>
  <BaseCard padding="none" class="block overflow-hidden">
    <div class="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center dark:border-gray-800">
      <div class="min-w-0 flex-1">
        <h3 class="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Gastos de la OT
          <HelpTooltip
            :size="14"
            width="w-72"
            text="Pagos a terceros para esta OT (tapicería, vidrio, laqueado, fletes). Suman al costo real. Solo se registran con la OT en proceso."
          />
        </h3>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Tercerizados y fletes. Total en {{ baseCurrency }}: {{ format(totalBase) }}
        </p>
        <p v-if="canWrite && !canLog" class="mt-0.5 text-xs text-warning-600 dark:text-warning-500">{{ WORK_DISABLED_HINT }}.</p>
      </div>
      <span v-if="canWrite" class="flex" :title="canLog ? undefined : WORK_DISABLED_HINT">
        <BaseButton variant="primary" size="sm" icon="lucide:plus" class="w-full sm:w-auto" :disabled="!canLog" @click="openExpense(null)">Registrar gasto</BaseButton>
      </span>
    </div>
    <div class="overflow-x-auto">
      <table class="min-w-full">
        <thead class="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
          <tr>
            <th :class="th">Fecha</th>
            <th :class="th">Descripción</th>
            <th :class="th">Proveedor</th>
            <th :class="[th, 'text-right']">Monto</th>
            <th :class="[th, 'text-right']">
              <span class="inline-flex items-center gap-1">
                T. C.
                <HelpTooltip :size="13" width="w-64" :text="`Tipo de cambio usado para pasar el monto a ${baseCurrency}. «—» si el gasto ya está en ${baseCurrency}.`" />
              </span>
            </th>
            <th :class="[th, 'text-right']">En {{ baseCurrency }}</th>
            <th v-if="editable" :class="[th, 'w-12']" />
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          <tr v-for="e in expenses" :key="e.id">
            <td :class="[td, 'whitespace-nowrap text-gray-600 dark:text-gray-400']">{{ formatDate(e.incurredAt) }}</td>
            <td :class="[td, 'text-gray-800 dark:text-white/90']">{{ e.description }}</td>
            <td :class="[td, 'text-gray-600 dark:text-gray-400']">{{ e.supplierName ?? '—' }}</td>
            <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ format(e.amount, e.currency) }}</td>
            <td :class="[td, 'text-right whitespace-nowrap tabular-nums text-gray-500']">{{ e.exchangeRate ?? '—' }}</td>
            <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums']">{{ format(e.amountBase) }}</td>
            <td v-if="editable" :class="[td, 'text-right']">
              <ActionsDropdown
                :items="[
                  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openExpense(e) },
                  { label: 'Quitar', icon: 'lucide:trash-2', onClick: () => void remove(e) },
                ]"
              />
            </td>
          </tr>
          <tr v-if="!expenses.length">
            <td :colspan="editable ? 7 : 6" class="px-4 py-12 text-center text-sm text-gray-400">Sin gastos registrados.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-model="open" :title="editing ? 'Editar gasto' : 'Registrar gasto'" size="lg" persistent>
      <form id="produccion-ot-gasto-form" class="space-y-4" novalidate @submit.prevent="save">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormInput v-model="form.description" class="md:col-span-6" label="Descripción" required placeholder="Tapizado, flete, laqueado externo…" :error="err('description')" />
          <FormInput v-model="form.amount" class="md:col-span-2" type="text" inputmode="decimal" label="Monto" required help="Importe del comprobante, en la moneda que elija al lado." :error="err('amount')" />
          <FormSelect
            :model-value="form.currency"
            class="md:col-span-2"
            label="Moneda"
            :help="`Moneda del comprobante. Si no es ${baseCurrency}, debe indicar el tipo de cambio.`"
            :options="currencyOptions"
            @update:model-value="form.currency = ($event as string | null) ?? baseCurrency"
          />
          <FormInput
            v-model="form.exchangeRate"
            class="md:col-span-2"
            type="text"
            inputmode="decimal"
            label="Tipo de cambio"
            :help="`Cuántos ${baseCurrency} vale 1 unidad de la moneda del gasto. Ej.: 3.75 si el dólar está a S/ 3.75.`"
            :required="isForeign"
            :disabled="!isForeign"
            :hint="isForeign ? `${baseCurrency} por 1 ${form.currency}` : 'Moneda base'"
            :error="err('exchangeRate')"
          />
          <FormInput v-model="form.incurredAt" class="md:col-span-3" type="date" label="Fecha" required :error="err('incurredAt')" />
          <FormCombobox v-model="form.supplierId" class="md:col-span-3" label="Proveedor" :options="supplierOptions" :loading="loadingSuppliers" placeholder="Buscar proveedor…" />
        </div>
        <p v-if="isForeign && preview != null" class="text-sm text-gray-600 dark:text-gray-400">
          Equivale a <strong>{{ format(preview) }}</strong>
        </p>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="produccion-ot-gasto-form" variant="primary" icon="lucide:save" :loading="m.saveExpense.isPending.value">
            Guardar
          </BaseButton>
        </div>
      </template>
    </BaseModal>
  </BaseCard>
</template>
