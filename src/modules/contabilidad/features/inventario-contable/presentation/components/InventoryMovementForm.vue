<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { toCalendarDateString } from '@shared/utils/formatters'
import {
  INVENTORY_DOCUMENT_TYPE_LABELS,
  INVENTORY_INBOUND_REASONS,
  INVENTORY_OPERATION_TYPE_BY_REASON,
  INVENTORY_OUTBOUND_REASONS,
  INVENTORY_REASON_LABELS,
  type ContabilidadInventoryItemDTO,
  type CreateInventoryMovementBody,
} from '../../domain/inventory.types'
import { MOVEMENT_TYPE_HELP, OFFSET_HELP, REASON_HELP } from '../../domain/inventory-labels'
import { formatInventoryAmount, formatQuantity } from '../../domain/inventory-format'
/**
 * Formulario del movimiento de inventario: tipo, motivo (tabla 12), cantidad y costo,
 * comprobante (tabla 10) y contrapartida de las compras. Genera su asiento al registrarse.
 */
const props = defineProps<{
  items: ContabilidadInventoryItemDTO[]
  formId: string
  defaultDate: string
  initialItemId?: string
}>()
const emit = defineEmits<{ submit: [body: CreateInventoryMovementBody] }>()

const form = reactive({
  itemId: props.initialItemId ?? '',
  movementType: 'IN' as 'IN' | 'OUT' | 'ADJUST',
  reason: 'COMPRA',
  movementDate: props.defaultDate || toCalendarDateString(),
  quantity: '' as string | number,
  unitCost: '' as string | number,
  offsetType: 'VARIATION',
  documentType: '',
  documentSeries: '',
  documentNumber: '',
  notes: '',
})
const errors = ref<Record<string, string>>({})

const item = computed(() => props.items.find((i) => i.id === form.itemId))
const itemOptions = computed(() =>
  props.items.map((i) => ({
    value: i.id,
    label: `${i.code} — ${i.description}`,
    description: `Stock ${formatQuantity(i.quantityOnHand, i.unit)} · ${i.costMethodLabel || i.costMethod}`,
  })),
)

const qty = computed(() => Number(String(form.quantity).replace(',', '.')))
const direction = computed<'IN' | 'OUT'>(() =>
  form.movementType === 'IN' ? 'IN' : form.movementType === 'OUT' ? 'OUT' : qty.value < 0 ? 'OUT' : 'IN',
)

const typeOptions = [
  { value: 'IN', label: 'Entrada', description: 'Aumenta el stock', icon: 'lucide:arrow-down-to-line' },
  { value: 'OUT', label: 'Salida', description: 'Disminuye el stock', icon: 'lucide:arrow-up-from-line' },
  { value: 'ADJUST', label: 'Ajuste', description: 'Corrige tras un conteo', icon: 'lucide:sliders-horizontal' },
]

const reasonOptions = computed(() => {
  let keys: string[]
  if (form.movementType === 'IN') keys = INVENTORY_INBOUND_REASONS.filter((r) => r !== 'AJUSTE')
  else if (form.movementType === 'OUT') keys = INVENTORY_OUTBOUND_REASONS.filter((r) => r !== 'AJUSTE')
  else keys = qty.value < 0 ? ['AJUSTE', 'MERMA'] : ['AJUSTE']
  return keys.map((k) => ({ value: k, label: INVENTORY_REASON_LABELS[k] ?? k }))
})
watch(reasonOptions, (opts) => {
  if (!opts.some((o) => o.value === form.reason)) form.reason = opts[0]?.value ?? ''
})

const operationHint = computed(() => {
  const op = INVENTORY_OPERATION_TYPE_BY_REASON[form.reason]
  return op ? `Tipo de operación SUNAT: ${op.code} — ${op.label}` : undefined
})

const needsUnitCost = computed(() => direction.value === 'IN')
const showOffset = computed(
  () => (direction.value === 'IN' && form.reason === 'COMPRA') || form.reason === 'DEVOLUCION_PROVEEDOR',
)
const offsetOptions = [
  { value: 'VARIATION', label: 'Compra ya registrada', description: 'Dr 20 / Cr 61 (variación de existencias)', icon: 'lucide:file-check' },
  { value: 'PAYABLE', label: 'Sin comprobante en Compras', description: 'Dr 20 / Cr 421 (por pagar)', icon: 'lucide:file-clock' },
]

const documentTypeOptions = [
  { value: '', label: 'Sin comprobante' },
  ...Object.entries(INVENTORY_DOCUMENT_TYPE_LABELS).map(([value, label]) => ({ value, label: `${value} — ${label}` })),
]

const previewTotal = computed(() => {
  const cost = Number(String(form.unitCost).replace(',', '.'))
  if (!needsUnitCost.value || !Number.isFinite(qty.value) || !Number.isFinite(cost)) return null
  return Math.abs(qty.value) * cost
})

watch(
  () => ({ ...form }),
  () => {
    if (Object.keys(errors.value).length) validate()
  },
)

function validate() {
  const e: Record<string, string> = {}
  if (!form.itemId) e.itemId = 'Elija el ítem'
  if (!form.movementDate) e.movementDate = 'Ingrese la fecha'
  if (!form.reason) e.reason = 'Elija el motivo'
  if (form.quantity === '' || !Number.isFinite(qty.value) || qty.value === 0) e.quantity = 'Ingrese una cantidad distinta de cero'
  else if (form.movementType !== 'ADJUST' && qty.value < 0) e.quantity = 'La cantidad debe ser positiva'
  if (needsUnitCost.value) {
    const cost = Number(String(form.unitCost).replace(',', '.'))
    if (form.unitCost === '' || !Number.isFinite(cost) || cost <= 0) e.unitCost = 'Ingrese el costo unitario'
  }
  if (form.documentType && !form.documentNumber.trim()) e.documentNumber = 'Ingrese el número del comprobante'
  errors.value = e
  return Object.keys(e).length === 0
}

function onSubmit() {
  if (!validate()) return
  emit('submit', {
    itemId: form.itemId,
    movementType: form.movementType,
    reason: form.reason,
    movementDate: form.movementDate,
    quantity: String(form.quantity),
    unitCost: needsUnitCost.value ? String(form.unitCost) : undefined,
    offsetType: showOffset.value ? form.offsetType : undefined,
    documentType: form.documentType || null,
    documentSeries: form.documentType ? form.documentSeries.trim() || null : null,
    documentNumber: form.documentType ? form.documentNumber.trim() || null : null,
    notes: form.notes.trim() || null,
  })
}
</script>

<template>
  <form :id="formId" class="space-y-4" novalidate @submit.prevent="onSubmit">
    <FormSectionCard title="Movimiento" :help-items="MOVEMENT_TYPE_HELP">
      <div class="grid gap-4 sm:grid-cols-2">
        <FormCombobox
          v-model="form.itemId"
          label="Ítem"
          class="sm:col-span-2"
          placeholder="Buscar por código o descripción…"
          :options="itemOptions"
          :hint="item ? `Stock actual ${formatQuantity(item.quantityOnHand, item.unit)} · ${item.costMethodLabel || item.costMethod}` : undefined"
          :error="errors.itemId"
          required
        />
        <OptionCardGroup v-model="form.movementType" label="Tipo" :options="typeOptions" :columns="3" class="sm:col-span-2" />
        <FormSelect
          v-model="form.reason"
          label="Motivo"
          :help="REASON_HELP"
          :options="reasonOptions"
          :hint="operationHint"
          :error="errors.reason"
          required
        />
        <FormInput
          v-model="form.movementDate"
          type="date"
          label="Fecha"
          help="Debe caer en un periodo abierto y no ser anterior al último movimiento del ítem (el kárdex se registra en orden cronológico)."
          :error="errors.movementDate"
          required
        />
        <FormInput
          v-model="form.quantity"
          type="number"
          inputmode="decimal"
          step="any"
          :label="item ? `Cantidad (${item.unit})` : 'Cantidad'"
          :help="form.movementType === 'ADJUST' ? 'Positiva si sobra stock (entrada); negativa si falta (salida).' : 'Cantidad que entra o sale, en la unidad del ítem.'"
          :error="errors.quantity"
          required
        />
        <FormInput
          v-if="needsUnitCost"
          v-model="form.unitCost"
          type="number"
          inputmode="decimal"
          step="any"
          min="0"
          label="Costo unitario (S/)"
          help="Costo de adquisición o producción por unidad, sin IGV. Las salidas no lo piden: se valoran con el método de costeo del ítem."
          :hint="previewTotal != null ? `Total ${formatInventoryAmount(previewTotal)}` : undefined"
          :error="errors.unitCost"
          required
        />
        <p v-else class="self-end pb-2 text-theme-xs text-gray-500 dark:text-gray-400">
          La salida se valora al costo {{ item?.costMethod === 'PEPS' ? 'de los lotes más antiguos (PEPS)' : 'promedio del saldo' }}.
        </p>
      </div>
    </FormSectionCard>

    <FormSectionCard v-if="showOffset" title="Contrapartida" :help-items="OFFSET_HELP">
      <OptionCardGroup v-model="form.offsetType" :options="offsetOptions" />
    </FormSectionCard>

    <FormSectionCard title="Comprobante" help="Documento que sustenta el movimiento (tabla 10 de SUNAT). Se informa en el formato 13.1.">
      <div class="grid gap-4 sm:grid-cols-3">
        <FormSelect v-model="form.documentType" label="Tipo" :options="documentTypeOptions" />
        <FormInput v-model="form.documentSeries" label="Serie" placeholder="F001" maxlength="20" :disabled="!form.documentType" />
        <FormInput
          v-model="form.documentNumber"
          label="Número"
          placeholder="123"
          maxlength="20"
          :disabled="!form.documentType"
          :error="errors.documentNumber"
          :required="Boolean(form.documentType)"
        />
        <FormTextarea v-model="form.notes" label="Notas" :rows="2" class="sm:col-span-3" />
      </div>
    </FormSectionCard>
  </form>
</template>
