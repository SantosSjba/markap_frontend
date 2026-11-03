<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { Switch } from '@shared/presentation/ui/switch'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import {
  COMPANY_ACCOUNT_KIND_OPTIONS,
  bankAccountTypeLabel,
  type CompanyAccount,
  type CompanyAccountKind,
  type CompanyAccountsAppSlug,
} from '../../domain/company-account.types'
import {
  useCompanyAccounts,
  useDeleteCompanyAccount,
  useUpdateCompanyAccount,
} from '../composables/useCompanyAccounts'
import CompanyAccountFormModal from './CompanyAccountFormModal.vue'
/**
 * Configuración: cuentas de la empresa donde ingresan o desde donde salen los pagos
 * (comisiones). Agrupadas por tipo; las inactivas dejan de ofrecerse al registrar pagos,
 * pero los pagos ya registrados las conservan.
 */
const props = defineProps<{
  applicationSlug: CompanyAccountsAppSlug
  canWrite: boolean
  canAdmin: boolean
  /** Para qué se usan en esta aplicación (texto de ayuda) */
  description: string
}>()

const accountsQuery = useCompanyAccounts(props.applicationSlug, true)
const accounts = computed(() => accountsQuery.data.value ?? [])
const groups = computed(() =>
  COMPANY_ACCOUNT_KIND_OPTIONS.map((k) => ({ ...k, items: accounts.value.filter((a) => a.kind === k.value) })),
)

const { mutate: updateAccount, isPending: updating } = useUpdateCompanyAccount(props.applicationSlug)
const { mutate: deleteAccount } = useDeleteCompanyAccount(props.applicationSlug)

const formOpen = ref(false)
const editing = ref<CompanyAccount | null>(null)
const initialKind = ref<CompanyAccountKind>('BANK_ACCOUNT')
function openCreate(kind: CompanyAccountKind) {
  editing.value = null
  initialKind.value = kind
  formOpen.value = true
}
function openEdit(account: CompanyAccount) {
  editing.value = account
  formOpen.value = true
}

async function confirmDelete(account: CompanyAccount) {
  const ok = await markapAlert.confirm({
    title: 'Eliminar cuenta',
    text: account.usageCount
      ? `${account.label} tiene ${account.usageCount} pago(s) registrados; los conservarán, pero ya no podrá elegirse.`
      : `Se eliminará ${account.label}.`,
    confirmText: 'Sí, eliminar',
    icon: 'warning',
  })
  if (ok) deleteAccount(account)
}

/** Línea de detalle: entidad · modalidad · moneda · número */
function detail(a: CompanyAccount): string {
  return [
    a.alias ? a.institutionDisplayName : null,
    a.kind === 'BANK_ACCOUNT' ? bankAccountTypeLabel(a.accountType) : null,
    a.currency,
    a.accountNumber,
  ]
    .filter(Boolean)
    .join(' · ')
}
</script>

<template>
  <div class="space-y-4">
    <p class="text-sm text-gray-500 dark:text-gray-400">{{ description }}</p>
    <LoadingState v-if="accountsQuery.isPending.value" />
    <BaseCard v-else-if="accountsQuery.isError.value" class="block space-y-3 text-center">
      <p class="text-sm text-error-500">{{ getApiErrorMessage(accountsQuery.error.value) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => accountsQuery.refetch()">Reintentar</BaseButton>
    </BaseCard>
    <div v-else class="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
      <FormSectionCard
        v-for="g in groups"
        :key="g.value"
        :title="g.label"
        :subtitle="g.items.length ? `${g.items.filter((x) => x.isActive).length} activas de ${g.items.length}` : g.description"
        :icon="g.icon"
        show-icon
      >
        <template v-if="canWrite" #actions>
          <BaseButton variant="outline" size="sm" icon="lucide:plus" @click="openCreate(g.value)">Agregar</BaseButton>
        </template>
        <ul v-if="g.items.length" class="divide-y divide-gray-100 dark:divide-gray-800">
          <li v-for="a in g.items" :key="a.id" class="flex items-start gap-3 py-3">
            <div class="min-w-0 flex-1">
              <p
                class="truncate text-sm font-medium"
                :class="a.isActive ? 'text-gray-800 dark:text-white/90' : 'text-gray-400 line-through dark:text-gray-500'"
              >
                {{ a.alias || a.institutionDisplayName }}
              </p>
              <p class="truncate text-theme-xs text-gray-500 dark:text-gray-400">{{ detail(a) }}</p>
              <p v-if="a.cci" class="truncate text-theme-xs text-gray-500 dark:text-gray-400">CCI {{ a.cci }}</p>
              <p class="mt-0.5 truncate text-theme-xs text-gray-400 dark:text-gray-500">
                {{ a.holderName }}<template v-if="a.holderDocument"> · {{ a.holderDocument }}</template>
              </p>
              <Badge v-if="a.usageCount" variant="neutral" class="mt-1">
                {{ a.usageCount }} {{ a.usageCount === 1 ? 'pago' : 'pagos' }}
              </Badge>
            </div>
            <BaseButton v-if="canWrite" variant="ghost" size="sm" icon="lucide:pencil" :aria-label="`Editar ${a.label}`" @click="openEdit(a)" />
            <BaseButton
              v-if="canAdmin"
              variant="ghost"
              size="sm"
              icon="lucide:trash-2"
              :aria-label="`Eliminar ${a.label}`"
              @click="confirmDelete(a)"
            />
            <Switch
              :model-value="a.isActive"
              :disabled="!canWrite || updating"
              :aria-label="a.isActive ? `Desactivar ${a.label}` : `Activar ${a.label}`"
              @update:model-value="(v: boolean) => updateAccount({ id: a.id, data: { isActive: v } })"
            />
          </li>
        </ul>
        <p v-else class="text-sm text-gray-400 dark:text-gray-500">Sin registros.</p>
      </FormSectionCard>
    </div>

    <CompanyAccountFormModal
      v-model="formOpen"
      :application-slug="applicationSlug"
      :account="editing"
      :initial-kind="initialKind"
    />
  </div>
</template>
