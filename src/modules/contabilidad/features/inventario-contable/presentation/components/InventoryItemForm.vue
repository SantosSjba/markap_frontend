<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { useContabilidadAccountsTree } from '../../../plan-cuentas/presentation/composables/useContabilidadAccounts'
import type { ContabilidadAccountDTO } from '../../../plan-cuentas/domain/account.types'
import {
  INVENTORY_STOCK_TYPE_LABELS,
  INVENTORY_UNIT_OPTIONS,
  type ContabilidadInventoryItemDTO,
  type CreateInventoryItemBody,
} from '../../domain/inventory.types'
import { COST_METHOD_HELP } from '../../domain/inventory-labels'
/**
 * Formulario del ítem de inventario (alta y edición). Con movimientos, la cuenta y el método
 * de costeo quedan bloqueados (el backend también lo valida).
 */
const props = defineProps<{
  initial?: ContabilidadInventoryItemDTO | null
  formId: string
}>()
const emit = defineEmits<{ submit: [body: CreateInventoryItemBody] }>()

const isEditing = computed(() => Boolean(props.initial))
const locked = computed(() => Boolean(props.initial?.hasMovements))

const form = reactive({
  code: props.initial?.code ?? '',
  description: props.initial?.description ?? '',
  accountId: props.initial?.accountId ?? '',
  unit: props.initial?.unit ?? 'UN',
  stockType: props.initial?.stockType ?? '',
  costMethod: props.initial?.costMethod ?? 'PROMEDIO',
  minStock: props.initial?.minStock != null ? String(Number(props.initial.minStock)) : '',
})
const errors = ref<Record<string, string>>({})

const emptySearch = ref('')
const { data: accountsData, isLoading: loadingAccounts } = useContabilidadAccountsTree(emptySearch)
/** Cuentas de movimiento de existencias (20 a 28) */
const accountOptions = computed(() => {
  const out: { value: string; label: string }[] = []
  const walk = (nodes: ContabilidadAccountDTO[]) => {
    for (const n of nodes) {
      if (n.isMovement && n.isActive && /^2[0-8]/.test(n.code)) out.push({ value: n.id, label: `${n.code} — ${n.name}` })
      if (n.children?.length) walk(n.children)
    }
  }
  walk(accountsData.value?.tree ?? [])
  if (props.initial && !out.some((o) => o.value === props.initial!.accountId)) {
    out.unshift({ value: props.initial.accountId, label: `${props.initial.accountCode} — ${props.initial.accountName}` })
  }
  return out
})

const unitOptions = computed(() =>
  INVENTORY_UNIT_OPTIONS.some((u) => u.value === form.unit)
    ? INVENTORY_UNIT_OPTIONS
    : [{ value: form.unit, label: form.unit }, ...INVENTORY_UNIT_OPTIONS],
)
const stockTypeOptions = [
  { value: '', label: 'Según la cuenta contable' },
  ...Object.entries(INVENTORY_STOCK_TYPE_LABELS).map(([value, label]) => ({ value, label: `${value} — ${label}` })),
]
const costMethodOptions = [
  { value: 'PROMEDIO', label: 'Promedio ponderado', description: 'Costo promedio del saldo en cada salida.', icon: 'lucide:scale' },
  { value: 'PEPS', label: 'PEPS', description: 'Primeras entradas, primeras salidas.', icon: 'lucide:layers' },
]

watch(
  () => ({ ...form }),
  () => {
    if (Object.keys(errors.value).length) validate()
  },
)

function validate() {
  const e: Record<string, string> = {}
  if (!form.code.trim()) e.code = 'Ingrese el código'
  if (!form.description.trim()) e.description = 'Ingrese la descripción'
  if (!form.accountId) e.accountId = 'Elija la cuenta de existencias'
  if (!form.unit) e.unit = 'Elija la unidad'
  const min = form.minStock.trim().replace(',', '.')
  if (min && (!Number.isFinite(Number(min)) || Number(min) < 0)) e.minStock = 'Ingrese un número mayor o igual a 0'
  errors.value = e
  return Object.keys(e).length === 0
}

function onSubmit() {
  if (!validate()) return
  emit('submit', {
    code: form.code.trim(),
    description: form.description.trim(),
    accountId: form.accountId,
    unit: form.unit,
    stockType: form.stockType || undefined,
    costMethod: form.costMethod,
    minStock: form.minStock.trim() ? Number(form.minStock.trim().replace(',', '.')) : null,
  })
}
</script>

<template>
  <form :id="formId" class="space-y-4" novalidate @submit.prevent="onSubmit">
    <FormSectionCard title="Datos del ítem">
      <div class="grid gap-4 sm:grid-cols-2">
        <FormInput
          v-model="form.code"
          label="Código"
          help="Identificador interno del ítem (p. ej. MAT-001). Va al formato 13.1 y no se puede cambiar después."
          placeholder="MAT-001"
          :disabled="isEditing"
          :error="errors.code"
          required
          maxlength="40"
        />
        <FormSelect
          v-model="form.unit"
          label="Unidad"
          help="Cómo se cuenta o mide el ítem. Define los decimales de las cantidades y la unidad SUNAT (tabla 6) del formato 13.1."
          :options="unitOptions"
          :error="errors.unit"
          required
        />
        <FormInput
          v-model="form.description"
          label="Descripción"
          class="sm:col-span-2"
          :error="errors.description"
          required
          maxlength="200"
        />
        <FormInput
          v-model="form.minStock"
          label="Stock mínimo"
          help="Cantidad a partir de la cual el ítem aparece como «bajo mínimo» para reponerlo. Déjelo vacío si no quiere controlarlo."
          inputmode="decimal"
          placeholder="Sin control"
          :error="errors.minStock"
        />
      </div>
    </FormSectionCard>

    <FormSectionCard title="Contabilidad" help="La cuenta y el método de costeo quedan fijos cuando el ítem ya tiene movimientos.">
      <div class="grid gap-4">
        <FormCombobox
          v-model="form.accountId"
          label="Cuenta de existencias"
          help="Cuenta del elemento 2 (20 mercaderías, 21 productos terminados, 24 materias primas, 25 materiales auxiliares, 26 envases…) donde se registra el valor del ítem."
          :options="accountOptions"
          :loading="loadingAccounts"
          placeholder="Buscar cuenta 20–28…"
          :disabled="locked"
          :hint="locked ? 'Bloqueada: el ítem tiene movimientos.' : undefined"
          :error="errors.accountId"
          required
        />
        <FormSelect
          v-model="form.stockType"
          label="Tipo de existencia"
          help="Tabla 5 de SUNAT para el formato 13.1. Si lo deja en automático se toma de la cuenta (20 → mercaderías, 21 → productos terminados…)."
          :options="stockTypeOptions"
        />
        <OptionCardGroup
          v-model="form.costMethod"
          label="Método de costeo"
          :help="COST_METHOD_HELP.map((h) => `${h.term}: ${h.text}`).join(' ')"
          :options="costMethodOptions"
          :disabled="locked"
        />
        <p v-if="locked" class="text-theme-xs text-gray-500 dark:text-gray-400">
          El método de costeo está bloqueado porque el ítem ya tiene movimientos.
        </p>
      </div>
    </FormSectionCard>
  </form>
</template>
