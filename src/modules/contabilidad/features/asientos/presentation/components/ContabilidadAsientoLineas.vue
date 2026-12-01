<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import type { JournalLineFormRow } from '../../domain/journal.types'
import { applyForeignToPenLine, hasAmount, newJournalLineRow } from '../../domain/journal.utils'
import { ASIENTO_HELP } from '../labels'

/**
 * Líneas del asiento: una tarjeta por línea. En pantallas pequeñas los campos se apilan;
 * desde `lg` la fila principal va en 12 columnas (cuenta · debe · haber · centro de costo).
 * Moneda extranjera, tercero y detalle se despliegan por línea («Más datos»).
 */
const lines = defineModel<JournalLineFormRow[]>({ required: true })

defineProps<{
  accountOptions: { value: string; label: string; description?: string }[]
  costCenterOptions: { value: string; label: string }[]
  currencyOptions: { value: string; label: string }[]
  canWrite: boolean
}>()

const expanded = ref<Record<string, boolean>>({})

function hasExtra(line: JournalLineFormRow) {
  return Boolean(
    line.costCenterId || line.foreignCurrency || line.auxiliaryRuc || line.auxiliaryDoc || line.description,
  )
}

function isExpanded(line: JournalLineFormRow) {
  return expanded.value[line.key] ?? hasExtra(line)
}

function toggle(line: JournalLineFormRow) {
  expanded.value = { ...expanded.value, [line.key]: !isExpanded(line) }
}

function addLine() {
  lines.value = [...lines.value, newJournalLineRow()]
}

function removeLine(index: number) {
  if (lines.value.length <= 2) {
    void markapAlert.toast.warning('El asiento requiere al menos dos líneas')
    return
  }
  lines.value = lines.value.filter((_, i) => i !== index)
}

function onDebit(line: JournalLineFormRow, value: string | number | null | undefined) {
  line.debit = value ?? ''
  if (hasAmount(line.debit)) line.credit = ''
}

function onCredit(line: JournalLineFormRow, value: string | number | null | undefined) {
  line.credit = value ?? ''
  if (hasAmount(line.credit)) line.debit = ''
}

function onCurrency(line: JournalLineFormRow, value: string | number | null | undefined) {
  line.foreignCurrency = value ? String(value) : ''
  if (!line.foreignCurrency) {
    line.foreignAmount = ''
    line.exchangeRate = ''
  }
}
</script>

<template>
  <div class="space-y-3">
    <div
      v-for="(line, index) in lines"
      :key="line.key"
      class="rounded-xl border border-gray-200 p-3 dark:border-gray-800 sm:p-4"
    >
      <div class="mb-2 flex items-center justify-between gap-2">
        <span class="text-theme-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
          Línea {{ index + 1 }}
        </span>
        <div class="flex items-center gap-1">
          <BaseButton variant="ghost" size="sm" type="button" @click="toggle(line)">
            <AppIcon :icon="isExpanded(line) ? 'lucide:chevron-up' : 'lucide:chevron-down'" :size="14" />
            {{ isExpanded(line) ? 'Menos datos' : 'Más datos' }}
          </BaseButton>
          <IconButton
            v-if="canWrite"
            icon="lucide:trash-2"
            label="Quitar línea"
            variant="ghost"
            danger
            @click="removeLine(index)"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-12">
        <FormCombobox
          v-model="line.accountId"
          class="col-span-2 lg:col-span-6 2xl:col-span-8"
          label="Cuenta"
          :help="index === 0 ? ASIENTO_HELP.account : undefined"
          :options="accountOptions"
          placeholder="Buscar código o nombre…"
          empty-text="Sin cuentas de movimiento"
          required
        />
        <FormInput
          :model-value="line.debit"
          class="lg:col-span-3 2xl:col-span-2"
          label="Debe (S/)"
          :help="index === 0 ? ASIENTO_HELP.debitCredit : undefined"
          inputmode="decimal"
          placeholder="0.00"
          input-class="text-right tabular-nums"
          @update:model-value="onDebit(line, $event)"
        />
        <FormInput
          :model-value="line.credit"
          class="lg:col-span-3 2xl:col-span-2"
          label="Haber (S/)"
          inputmode="decimal"
          placeholder="0.00"
          input-class="text-right tabular-nums"
          @update:model-value="onCredit(line, $event)"
        />
      </div>

      <div v-if="isExpanded(line)" class="mt-3 grid grid-cols-2 gap-3 border-t border-dashed border-gray-200 pt-3 dark:border-gray-800 lg:grid-cols-12">
        <FormSelect
          v-model="line.costCenterId"
          class="col-span-2 lg:col-span-6"
          label="Centro de costo"
          :help="ASIENTO_HELP.costCenter"
          :options="costCenterOptions"
        />
        <FormSelect
          :model-value="line.foreignCurrency"
          class="col-span-2 lg:col-span-6"
          label="Moneda"
          :help="ASIENTO_HELP.currency"
          :options="currencyOptions"
          @update:model-value="onCurrency(line, $event)"
        />
        <FormInput
          v-model="line.foreignAmount"
          class="lg:col-span-3"
          label="Importe en moneda"
          inputmode="decimal"
          placeholder="0.00"
          input-class="text-right tabular-nums"
          :disabled="!line.foreignCurrency"
          @blur="applyForeignToPenLine(line)"
        />
        <FormInput
          v-model="line.exchangeRate"
          class="lg:col-span-3"
          label="Tipo de cambio"
          :help="ASIENTO_HELP.exchangeRate"
          inputmode="decimal"
          placeholder="0.000"
          input-class="text-right tabular-nums"
          :disabled="!line.foreignCurrency"
          @blur="applyForeignToPenLine(line)"
        />
        <FormInput
          v-model="line.auxiliaryRuc"
          class="lg:col-span-3"
          label="RUC del tercero"
          :help="ASIENTO_HELP.auxiliary"
          inputmode="numeric"
          :maxlength="11"
          placeholder="20XXXXXXXXX"
        />
        <FormInput
          v-model="line.auxiliaryDoc"
          class="lg:col-span-3"
          label="Documento del tercero"
          placeholder="F001-123"
        />
        <FormInput
          v-model="line.description"
          class="col-span-2 lg:col-span-12"
          label="Detalle de la línea"
          placeholder="Opcional: detalle propio de esta línea"
        />
      </div>
    </div>

    <BaseButton v-if="canWrite" variant="outline" type="button" block icon="lucide:plus" @click="addLine">
      Agregar línea
    </BaseButton>
  </div>
</template>
