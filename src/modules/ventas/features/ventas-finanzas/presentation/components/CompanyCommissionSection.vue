<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatCurrency, formatShortDate, toCalendarDateString } from '@shared/utils/formatters'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import CompanyAccountSelect from '@modules/company-accounts/presentation/components/CompanyAccountSelect.vue'
import {
  useVentasCollectCompanyCommission,
  useVentasCompanyCommission,
  useVentasCompanyCommissionPending,
  useVentasUpsertCompanyCommission,
} from '../composables/useVentasFinanzas'
/**
 * Comisión que cobra la inmobiliaria por la venta (ingreso de la empresa): se pacta en %
 * del precio final o monto fijo, en la moneda de la venta; al cobrarla se indica la cuenta
 * de la empresa donde ingresó. Aparece en Reportes › Comisiones.
 */
const props = defineProps<{
  closingId: string
  finalPrice: number
  currency: string
  canWrite: boolean
}>()

const closingId = computed(() => props.closingId)
const { data: commission, isLoading, isError, error, refetch } = useVentasCompanyCommission(closingId)
const money = (n: number) => formatCurrency(n, props.currency)
const paid = computed(() => commission.value?.status === 'PAID')

// ── Registrar / editar lo pactado ──
const { mutateAsync: upsert, isPending: saving } = useVentasUpsertCompanyCommission()
const editOpen = ref(false)
const form = ref({ calculationType: 'PERCENT' as 'PERCENT' | 'FIXED', percent: '', amount: '', dueDate: '', notes: '' })
const formError = ref('')
const calculationOptions = [
  { value: 'PERCENT', label: 'Porcentaje', description: 'Sobre el precio final de la venta', icon: 'lucide:percent' },
  { value: 'FIXED', label: 'Monto fijo', description: 'En la moneda de la venta', icon: 'lucide:banknote' },
]
const preview = computed(() => {
  const f = form.value
  if (f.calculationType === 'FIXED') return Number(f.amount) || 0
  return Math.round(((props.finalPrice * (Number(f.percent) || 0)) / 100) * 100) / 100
})
function openEdit() {
  const c = commission.value
  form.value = {
    calculationType: c?.calculationType ?? 'PERCENT',
    percent: c?.percentApplied != null ? String(c.percentApplied) : '',
    amount: c?.calculationType === 'FIXED' ? String(c.amount) : '',
    dueDate: c?.dueDate ?? '',
    notes: c?.notes ?? '',
  }
  formError.value = ''
  editOpen.value = true
}
async function submitEdit() {
  const f = form.value
  const percent = Number(f.percent)
  const amount = Number(f.amount)
  if (f.calculationType === 'PERCENT' && !(percent > 0 && percent <= 100))
    return void (formError.value = 'Indica un porcentaje mayor que 0 y hasta 100.')
  if (f.calculationType === 'FIXED' && !(amount > 0)) return void (formError.value = 'Indica un monto mayor que cero.')
  formError.value = ''
  try {
    await upsert({
      closingId: props.closingId,
      body: {
        calculationType: f.calculationType,
        percentApplied: f.calculationType === 'PERCENT' ? percent : null,
        amount: f.calculationType === 'FIXED' ? amount : null,
        dueDate: f.dueDate || null,
        notes: f.notes.trim() || null,
      },
    })
    editOpen.value = false
  } catch (err) {
    formError.value = getApiErrorMessage(err)
  }
}

// ── Registrar cobro ──
const { mutateAsync: collect, isPending: collecting } = useVentasCollectCompanyCommission()
const collectOpen = ref(false)
const collectDate = ref(toCalendarDateString())
const collectAccountId = ref<string | null>(null)
const collectError = ref('')
function openCollect() {
  collectDate.value = toCalendarDateString()
  collectAccountId.value = null
  collectError.value = ''
  collectOpen.value = true
}
async function submitCollect() {
  const c = commission.value
  if (!c) return
  if (!collectDate.value) return void (collectError.value = 'Indica la fecha de cobro.')
  if (!collectAccountId.value) return void (collectError.value = 'Selecciona la cuenta donde ingresó.')
  collectError.value = ''
  try {
    await collect({ id: c.id, paidAt: collectDate.value, accountId: collectAccountId.value })
    collectOpen.value = false
  } catch (err) {
    collectError.value = getApiErrorMessage(err)
  }
}

const { mutate: revert, isPending: reverting } = useVentasCompanyCommissionPending()
async function confirmRevert() {
  const c = commission.value
  if (!c) return
  const ok = await markapAlert.confirm({
    title: 'Volver a pendiente',
    text: `La comisión dejará de contar como cobrada el ${c.paidAt ? formatShortDate(c.paidAt) : ''} en ${c.account?.label ?? 'su cuenta'}.`,
    confirmText: 'Sí, volver a pendiente',
    icon: 'warning',
  })
  if (ok) revert(c.id)
}
</script>

<template>
  <section>
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p class="flex items-center gap-2 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
        <AppIcon icon="lucide:building-2" :size="14" />Comisión de la inmobiliaria
      </p>
      <div v-if="canWrite && !isLoading && !isError" class="flex gap-2">
        <BaseButton v-if="!paid" variant="outline" size="sm" :icon="commission ? 'lucide:pencil' : 'lucide:plus'" @click="openEdit">
          {{ commission ? 'Editar' : 'Registrar' }}
        </BaseButton>
        <BaseButton v-if="commission && !paid" variant="primary" size="sm" icon="lucide:circle-check" @click="openCollect">
          Registrar cobro
        </BaseButton>
        <BaseButton v-if="paid" variant="ghost" size="sm" icon="lucide:rotate-ccw" :loading="reverting" @click="confirmRevert">
          Volver a pendiente
        </BaseButton>
      </div>
    </div>
    <p v-if="isLoading" class="text-sm text-gray-500 dark:text-gray-400">Cargando comisión...</p>
    <div v-else-if="isError" class="flex flex-wrap items-center gap-2 text-sm">
      <span class="text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</span>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </div>
    <div v-else-if="commission" class="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-gray-50 p-3 text-sm dark:bg-white/3">
      <div class="min-w-0 space-y-0.5">
        <p class="font-semibold tabular-nums text-gray-800 dark:text-white/90">
          {{ money(commission.amount) }}
          <span v-if="commission.calculationType === 'PERCENT'" class="font-normal text-gray-500 dark:text-gray-400">
            · {{ commission.percentApplied }} % del precio final
          </span>
        </p>
        <p v-if="paid" class="text-theme-xs text-gray-500 dark:text-gray-400">
          Cobrada el {{ commission.paidAt ? formatShortDate(commission.paidAt) : '—' }}
        </p>
        <p v-else-if="commission.dueDate" class="text-theme-xs" :class="commission.isOverdue ? 'text-error-500 dark:text-error-400' : 'text-gray-500 dark:text-gray-400'">
          Cobro estimado {{ formatShortDate(commission.dueDate) }}
        </p>
        <p v-if="commission.account" class="flex items-center gap-1 text-theme-xs text-gray-500 dark:text-gray-400">
          <AppIcon icon="lucide:landmark" :size="12" class="shrink-0" />{{ commission.account.label }}
        </p>
        <p v-if="commission.notes" class="text-theme-xs text-gray-400 dark:text-gray-500">{{ commission.notes }}</p>
      </div>
      <Badge :variant="paid ? 'success' : commission.isOverdue ? 'error' : 'warning'">
        {{ paid ? 'Cobrada' : commission.isOverdue ? 'Pendiente (vencida)' : 'Pendiente' }}
      </Badge>
    </div>
    <p v-else class="text-sm text-gray-400 dark:text-gray-500">
      Sin comisión registrada. Registra lo que cobra la inmobiliaria por esta venta para seguir su cobro.
    </p>

    <BaseModal v-model="editOpen" :title="commission ? 'Editar comisión de la inmobiliaria' : 'Registrar comisión de la inmobiliaria'" size="md">
      <form id="company-commission-form" class="space-y-4" @submit.prevent="submitEdit">
        <OptionCardGroup v-model="form.calculationType" label="Cálculo" :options="calculationOptions" />
        <div class="grid gap-4 sm:grid-cols-2">
          <FormInput
            v-if="form.calculationType === 'PERCENT'"
            v-model="form.percent"
            type="number"
            inputmode="decimal"
            label="Porcentaje (%)"
            :hint="`Precio final: ${money(finalPrice)}`"
            required
          />
          <FormInput v-else v-model="form.amount" type="number" inputmode="decimal" :label="`Monto (${currency})`" required />
          <FormInput v-model="form.dueDate" type="date" label="Fecha estimada de cobro" />
        </div>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Comisión: <span class="font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ money(preview) }}</span>
        </p>
        <FormTextarea v-model="form.notes" label="Notas" placeholder="Quién la paga, acuerdos..." :rows="2" />
        <p v-if="formError" class="text-sm text-error-500 dark:text-error-400">{{ formError }}</p>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" @click="editOpen = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="company-commission-form" variant="primary" icon="lucide:save" :loading="saving">Guardar</BaseButton>
        </div>
      </template>
    </BaseModal>

    <BaseModal v-model="collectOpen" title="Registrar cobro de la comisión" size="sm">
      <form id="company-commission-collect" class="space-y-4" @submit.prevent="submitCollect">
        <p v-if="commission" class="text-sm text-gray-500 dark:text-gray-400">
          Monto: <span class="font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ money(commission.amount) }}</span>
        </p>
        <FormInput v-model="collectDate" type="date" label="Fecha de cobro" hint="Ubica el ingreso en Reportes" required />
        <CompanyAccountSelect v-model="collectAccountId" application-slug="ventas" :currency="currency" label="Cuenta donde ingresó" />
        <p v-if="collectError" class="text-sm text-error-500 dark:text-error-400">{{ collectError }}</p>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" @click="collectOpen = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="company-commission-collect" variant="primary" icon="lucide:circle-check" :loading="collecting">
            Confirmar cobro
          </BaseButton>
        </div>
      </template>
    </BaseModal>
  </section>
</template>
