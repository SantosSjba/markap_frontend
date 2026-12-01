<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { Switch } from '@shared/presentation/ui/switch'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import type { ProduccionAppSettingsDTO } from '../../domain/config.types'
import { useProduccionSaveSettings } from '../composables/useProduccionConfig'

/** Valores por defecto del módulo: moneda, precios y condiciones comerciales (layout de formulario de página). */
const props = defineProps<{ settings: ProduccionAppSettingsDTO; canWrite: boolean; baseCurrencyLocked?: boolean }>()

const CURRENCY_OPTIONS = [
  { value: 'PEN', label: 'Soles (PEN)' },
  { value: 'USD', label: 'Dólares (USD)' },
  { value: 'EUR', label: 'Euros (EUR)' },
]

interface Draft {
  baseCurrency: string
  defaultQuoteCurrency: string
  defaultUtilityPercent: string | number
  igvPercent: string | number
  woodWastePercent: string | number
  pricesIncludeIgv: boolean
  defaultDepositPercent: string | number
  quotationValidDays: string | number
  defaultLeadTimeDays: string | number
}
function fromSettings(s: ProduccionAppSettingsDTO): Draft {
  return {
    baseCurrency: s.baseCurrency ?? 'PEN',
    defaultQuoteCurrency: s.defaultQuoteCurrency ?? s.baseCurrency ?? 'PEN',
    defaultUtilityPercent: s.defaultUtilityPercent ?? 30,
    igvPercent: s.igvPercent,
    woodWastePercent: s.woodWastePercent,
    pricesIncludeIgv: !!s.pricesIncludeIgv,
    defaultDepositPercent: s.defaultDepositPercent ?? 50,
    quotationValidDays: s.quotationValidDays,
    defaultLeadTimeDays: s.defaultLeadTimeDays ?? 20,
  }
}
const form = ref<Draft>(fromSettings(props.settings))
watch(
  () => props.settings,
  (s) => (form.value = fromSettings(s)),
  { deep: true },
)

const dirty = computed(() => JSON.stringify(payload()) !== JSON.stringify(payloadOf(fromSettings(props.settings))))
function payloadOf(d: Draft) {
  return {
    baseCurrency: d.baseCurrency,
    defaultQuoteCurrency: d.defaultQuoteCurrency,
    defaultUtilityPercent: Number(d.defaultUtilityPercent),
    igvPercent: Number(d.igvPercent),
    woodWastePercent: Number(d.woodWastePercent),
    pricesIncludeIgv: d.pricesIncludeIgv,
    defaultDepositPercent: Number(d.defaultDepositPercent),
    quotationValidDays: Number(d.quotationValidDays),
    defaultLeadTimeDays: Number(d.defaultLeadTimeDays),
  }
}
const isBlank = (v: unknown) => v === '' || v === null || v === undefined
function blankErr(v: unknown) {
  return submitted.value && isBlank(v) ? 'Campo obligatorio' : undefined
}
const submitted = ref(false)
function payload() {
  return payloadOf(form.value)
}

const { mutate: save, isPending } = useProduccionSaveSettings()
function submit() {
  submitted.value = true
  const f = form.value
  if ([f.defaultUtilityPercent, f.igvPercent, f.woodWastePercent, f.defaultDepositPercent, f.quotationValidDays, f.defaultLeadTimeDays].some(isBlank)) {
    void markapAlert.toast.warning('Complete los campos obligatorios')
    return
  }
  const p = payload()
  const percents = [p.defaultUtilityPercent, p.igvPercent, p.woodWastePercent, p.defaultDepositPercent]
  if (percents.some((n) => !Number.isFinite(n) || n < 0 || n > 100)) {
    void markapAlert.toast.warning('Los porcentajes deben estar entre 0 y 100')
    return
  }
  if ([p.quotationValidDays, p.defaultLeadTimeDays].some((n) => !Number.isInteger(n) || n < 1)) {
    void markapAlert.toast.warning('Los días deben ser enteros de 1 en adelante')
    return
  }
  save(p as Partial<ProduccionAppSettingsDTO>)
}
</script>

<template>
  <form class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="submit">
    <div class="space-y-6 xl:col-span-2">
      <FormSectionCard title="Moneda" subtitle="Moneda base del módulo y de las cotizaciones nuevas">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormSelect
            v-model="form.baseCurrency"
            label="Moneda base"
            :options="CURRENCY_OPTIONS"
            :disabled="!canWrite || baseCurrencyLocked"
            :hint="baseCurrencyLocked ? 'Bloqueada: ya hay registros en esta moneda.' : undefined"
            help="Moneda en que se guardan costos, inventario y reportes. Se bloquea al registrar el primer movimiento, cotización, pedido u OT para no mezclar montos."
          />
          <FormSelect
            v-model="form.defaultQuoteCurrency"
            label="Moneda de cotización"
            :options="CURRENCY_OPTIONS"
            :disabled="!canWrite"
            help="Moneda que aparece elegida al crear una cotización nueva. Puede cambiarla en cada cotización."
          />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Precios" subtitle="Utilidad, impuestos y desperdicio al costear">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput v-model="form.defaultUtilityPercent" type="number" min="0" max="100" step="0.1" label="% de utilidad" required :error="blankErr(form.defaultUtilityPercent)" :disabled="!canWrite" help="Se suma al costo para calcular el precio sugerido. Ej.: costo S/ 1,000 con 30 % → precio sugerido S/ 1,300." />
          <FormInput v-model="form.igvPercent" type="number" min="0" max="100" step="0.01" label="IGV (%)" required :error="blankErr(form.igvPercent)" :disabled="!canWrite" help="Impuesto que se agrega a cotizaciones, pedidos y órdenes de compra con IGV. En Perú es 18 %." />
          <FormInput v-model="form.woodWastePercent" type="number" min="0" max="100" step="0.1" label="% de desperdicio" required :error="blankErr(form.woodWastePercent)" :disabled="!canWrite" help="Material extra que se suma al costear por cortes y mermas. Solo en categorías de material con «Desperdicio» activo (ej. Tableros)." />
        </div>
        <label class="mt-5 flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
          <Switch
            :model-value="form.pricesIncludeIgv"
            :disabled="!canWrite"
            aria-label="Los precios incluyen IGV"
            @update:model-value="(v: boolean) => (form.pricesIncludeIgv = v)"
          />
          Los precios de venta ya incluyen IGV
          <HelpTooltip
            title="Precios con IGV"
            text="Actívelo si los precios que maneja con sus clientes ya tienen el IGV dentro. Si está apagado, se entienden sin IGV."
            :size="14"
            width="w-72"
          />
        </label>
      </FormSectionCard>

      <FormSectionCard title="Comercial" subtitle="Condiciones por defecto de cotizaciones y pedidos">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput v-model="form.defaultDepositPercent" type="number" min="0" max="100" step="1" label="% de adelanto" required :error="blankErr(form.defaultDepositPercent)" :disabled="!canWrite" help="Parte del total que se propone cobrar como adelanto en cotizaciones y pedidos. Ej.: 50 % de S/ 2,000 = S/ 1,000 de adelanto." />
          <FormInput v-model="form.quotationValidDays" type="number" min="1" step="1" label="Vigencia (días)" required :error="blankErr(form.quotationValidDays)" :disabled="!canWrite" help="Días que la cotización mantiene su precio. Con 15 días, una cotización de hoy vence en 15 días." />
          <FormInput v-model="form.defaultLeadTimeDays" type="number" min="1" step="1" label="Plazo de entrega (días)" required :error="blankErr(form.defaultLeadTimeDays)" :disabled="!canWrite" help="Días que se proponen para fabricar y entregar. Con él se calcula la fecha prometida del pedido; puede cambiarla en cada caso." />
        </div>
      </FormSectionCard>
    </div>

    <aside class="space-y-6 xl:sticky xl:top-24">
      <FormSectionCard title="Resumen" subtitle="Valores que se aplicarán">
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between gap-3"><dt class="text-gray-500 dark:text-gray-400">Moneda base</dt><dd class="font-medium text-gray-800 dark:text-white/90">{{ form.baseCurrency }}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-gray-500 dark:text-gray-400">Utilidad</dt><dd class="font-medium text-gray-800 dark:text-white/90">{{ form.defaultUtilityPercent }}%</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-gray-500 dark:text-gray-400">IGV</dt><dd class="font-medium text-gray-800 dark:text-white/90">{{ form.igvPercent }}%</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-gray-500 dark:text-gray-400">Adelanto</dt><dd class="font-medium text-gray-800 dark:text-white/90">{{ form.defaultDepositPercent }}%</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-gray-500 dark:text-gray-400">Vigencia / plazo</dt><dd class="font-medium text-gray-800 dark:text-white/90">{{ form.quotationValidDays }} / {{ form.defaultLeadTimeDays }} días</dd></div>
        </dl>
      </FormSectionCard>

      <div class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <BaseButton v-if="canWrite" type="submit" variant="primary" icon="lucide:save" block :disabled="!dirty" :loading="isPending" loading-text="Guardando...">
          Guardar valores
        </BaseButton>
        <BaseButton variant="outline" type="button" block :disabled="!dirty" @click="form = fromSettings(settings); submitted = false">
          Descartar cambios
        </BaseButton>
        <p class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
          Los campos con <span class="text-error-500">*</span> son obligatorios. Se aplican a documentos nuevos.
        </p>
      </div>
    </aside>
  </form>
</template>
