<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { toCalendarDateString } from '@shared/utils/formatters'
import { formatAmount, formatContabilidadDate } from '../../../../presentation/utils/contabilidad-format'
import {
  useContabilidadSaveSettings,
  useContabilidadTaxParameters,
} from '../composables/useContabilidadConfig'
import {
  CONTABILIDAD_CURRENCY_OPTIONS,
  CONTABILIDAD_DECIMALS_OPTIONS,
  CONTABILIDAD_FISCAL_MONTH_OPTIONS,
  CONTABILIDAD_IGV_RATE_MODE_OPTIONS,
  CONTABILIDAD_TAX_REGIME_OPTIONS,
  type ContabilidadAppSettingsDTO,
} from '../../domain/config.types'
/**
 * Parámetros tributarios: régimen de renta, tasa de IGV (legal / MYPE / personalizada),
 * agentes SUNAT, SIRE y datos para libros obligatorios y pagos a cuenta.
 */

const props = defineProps<{ settings: ContabilidadAppSettingsDTO; canWrite: boolean }>()

const { mutate: saveSettings, isPending: saving } = useContabilidadSaveSettings()

interface Draft {
  taxRegime: string
  igvRateMode: string
  igvPercent: string
  isDetractionAgent: boolean
  isRetentionAgent: boolean
  isPerceptionAgent: boolean
  sireObligated: boolean
  previousYearIncome: string
  incomeTaxCoefficient: string
  currencyCode: string
  fiscalYearStartMonth: number
  amountDecimals: number
}

const draft = ref<Draft>(toDraft(props.settings))
const errors = ref<{ igvPercent?: string; previousYearIncome?: string; incomeTaxCoefficient?: string }>({})

function toDraft(s: ContabilidadAppSettingsDTO): Draft {
  return {
    taxRegime: s.taxRegime || 'GENERAL',
    igvRateMode: s.igvRateMode || 'LEGAL',
    igvPercent: s.igvPercent != null ? String(s.igvPercent) : '18',
    isDetractionAgent: s.isDetractionAgent,
    isRetentionAgent: s.isRetentionAgent,
    isPerceptionAgent: s.isPerceptionAgent,
    sireObligated: Boolean(s.sireObligated),
    previousYearIncome: s.previousYearIncome != null ? String(s.previousYearIncome) : '',
    incomeTaxCoefficient: s.incomeTaxCoefficient != null ? String(s.incomeTaxCoefficient) : '',
    currencyCode: s.currencyCode || 'PEN',
    fiscalYearStartMonth: s.fiscalYearStartMonth || 1,
    amountDecimals: s.amountDecimals || 2,
  }
}

watch(
  () => props.settings,
  (s) => {
    if (s) {
      draft.value = toDraft(s)
      errors.value = {}
    }
  },
)

const isCustomIgv = computed(() => draft.value.igvRateMode === 'CUSTOM')

const today = ref(toCalendarDateString())
const { data: taxParams, isLoading: loadingParams, isError: paramsError } = useContabilidadTaxParameters(today)

const uit = computed(() => taxParams.value?.params.uit ?? null)

function parseNumber(value: string): number | null {
  const raw = value.trim().replace(/,/g, '')
  if (!raw) return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : NaN
}

/** Libros obligatorios según ingresos del año anterior en UIT (y RER: solo registros). */
const requiredBooksHint = computed(() => {
  if (draft.value.taxRegime === 'RER') return 'RER: solo Registro de Ventas y Registro de Compras.'
  const income = parseNumber(draft.value.previousYearIncome)
  if (income === null || Number.isNaN(income) || !uit.value) return undefined
  const inUit = income / uit.value
  const uitText = `${formatAmount(inUit)} UIT`
  if (inUit <= 300) return `${uitText}: Registro de Ventas, Registro de Compras y Libro Diario simplificado.`
  if (inUit <= 500) return `${uitText}: Registros de Ventas y Compras, Libro Diario y Libro Mayor.`
  if (inUit <= 1700) return `${uitText}: además, Libro de Inventarios y Balances.`
  return `${uitText}: contabilidad completa.`
})

const regimeOptions = CONTABILIDAD_TAX_REGIME_OPTIONS.map((o) => ({ value: o.value, label: o.label }))
const igvModeOptions = CONTABILIDAD_IGV_RATE_MODE_OPTIONS.map((o) => ({ ...o }))
const currencyOptions = CONTABILIDAD_CURRENCY_OPTIONS.map((o) => ({ ...o }))
const monthOptions = CONTABILIDAD_FISCAL_MONTH_OPTIONS.map((o) => ({ ...o }))
const decimalsOptions = CONTABILIDAD_DECIMALS_OPTIONS.map((o) => ({ ...o }))

function validate(): boolean {
  const e: typeof errors.value = {}
  if (isCustomIgv.value) {
    const pct = parseNumber(draft.value.igvPercent)
    if (pct === null || Number.isNaN(pct) || pct < 0 || pct > 100) e.igvPercent = 'Ingrese un porcentaje entre 0 y 100.'
  }
  const income = parseNumber(draft.value.previousYearIncome)
  if (income !== null && (Number.isNaN(income) || income < 0)) e.previousYearIncome = 'Ingrese un monto válido (0 o más).'
  const coef = parseNumber(draft.value.incomeTaxCoefficient)
  if (coef !== null && (Number.isNaN(coef) || coef < 0 || coef >= 1)) {
    e.incomeTaxCoefficient = 'El coeficiente es una proporción menor que 1 (ej. 0.0150).'
  }
  errors.value = e
  return Object.keys(e).length === 0
}

function submit() {
  if (!validate()) return
  const body: Partial<ContabilidadAppSettingsDTO> = {
    taxRegime: draft.value.taxRegime,
    igvRateMode: draft.value.igvRateMode,
    isDetractionAgent: draft.value.isDetractionAgent,
    isRetentionAgent: draft.value.isRetentionAgent,
    isPerceptionAgent: draft.value.isPerceptionAgent,
    sireObligated: draft.value.sireObligated,
    previousYearIncome: parseNumber(draft.value.previousYearIncome),
    incomeTaxCoefficient: parseNumber(draft.value.incomeTaxCoefficient),
    currencyCode: draft.value.currencyCode,
    fiscalYearStartMonth: draft.value.fiscalYearStartMonth,
    amountDecimals: draft.value.amountDecimals,
  }
  if (isCustomIgv.value) body.igvPercent = parseNumber(draft.value.igvPercent) ?? 0
  saveSettings(body)
}
</script>

<template>
  <form class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="submit">
    <div class="space-y-6 xl:col-span-2">
      <FormSectionCard
        title="Impuesto a la renta"
        subtitle="Régimen y datos para los pagos a cuenta"
        help="El régimen define la tasa anual y cómo se calculan los pagos a cuenta mensuales en Tributos → Impuesto a la renta."
      >
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormSelect
            v-model="draft.taxRegime"
            class="md:col-span-2"
            label="Régimen tributario"
            help="RG: 29.5% anual; pago a cuenta con coeficiente o 1.5% (el mayor). RMT: 10% hasta 15 UIT de renta neta y 29.5% el exceso; pago a cuenta 1% si los ingresos del año no superan 300 UIT. RER: 1.5% mensual como cuota definitiva, ingresos hasta S/ 525,000. El Nuevo RUS no aplica a empresas."
            :options="regimeOptions"
            :disabled="!canWrite"
          />
          <FormInput
            v-model="draft.previousYearIncome"
            label="Ingresos netos del año anterior (S/)"
            help="Ventas netas del ejercicio anterior. Con este monto, expresado en UIT, se determinan los libros contables obligatorios (≤ 300 UIT, 300–500, 500–1,700, más de 1,700) y si el RMT paga a cuenta el 1%."
            inputmode="decimal"
            placeholder="0.00"
            :hint="requiredBooksHint"
            :error="errors.previousYearIncome"
            :disabled="!canWrite"
          />
          <FormInput
            v-model="draft.incomeTaxCoefficient"
            label="Coeficiente de pagos a cuenta"
            help="Impuesto calculado del año anterior ÷ ingresos netos del año anterior, con 4 decimales (ej. 0.0150). Se compara con el 1.5% y se paga el mayor. Déjelo vacío si el año anterior no hubo impuesto calculado."
            inputmode="decimal"
            placeholder="0.0000"
            :error="errors.incomeTaxCoefficient"
            :disabled="!canWrite || draft.taxRegime === 'RER'"
            :hint="draft.taxRegime === 'RER' ? 'No aplica al RER (paga 1.5% como cuota definitiva).' : undefined"
          />
        </div>
      </FormSectionCard>

      <FormSectionCard
        title="IGV"
        subtitle="Tasa que se aplica a ventas y compras"
        help="Desde 2025 el 18% se divide en IGV + Impuesto de Promoción Municipal (IPM) según una tabla por año (Ley 32387). En el comprobante siempre se informa el total."
      >
        <OptionCardGroup
          v-model="draft.igvRateMode"
          label="Modo de la tasa"
          help="Legal: la tasa vigente a la fecha de cada comprobante (2026: IGV 15.5% + IPM 2.5% = 18%). MYPE restaurantes y hoteles: tasa reducida opcional (2026: 8% + 2.5% = 10.5%; 2027: 15%; 2028: 18%). Personalizada: solo para casos especiales; usa el porcentaje que indique."
          :options="igvModeOptions"
          :columns="3"
          :disabled="!canWrite"
        />
        <div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput
            v-model="draft.igvPercent"
            label="Tasa personalizada (%)"
            help="Solo se usa con el modo «Personalizada». 0% se respeta (operaciones exoneradas)."
            inputmode="decimal"
            placeholder="18"
            :disabled="!canWrite || !isCustomIgv"
            :hint="isCustomIgv ? undefined : 'Se calcula automáticamente por fecha.'"
            :error="errors.igvPercent"
          />
        </div>
      </FormSectionCard>

      <FormSectionCard
        title="Designaciones SUNAT"
        subtitle="Marque solo si SUNAT lo designó"
        help="Ser agente obliga a practicar y declarar retenciones o percepciones a terceros (PDT 626 / 697). Las retenciones o percepciones que le hacen a la empresa se registran igual, sin necesidad de ser agente."
      >
        <div class="space-y-4">
          <FormCheckbox
            v-model="draft.isRetentionAgent"
            label="Agente de retención del IGV"
            help="Retiene el 3% del total a sus proveedores en operaciones mayores a S/ 700."
            description="Retiene 3% a proveedores"
            :disabled="!canWrite"
          />
          <FormCheckbox
            v-model="draft.isPerceptionAgent"
            label="Agente de percepción del IGV"
            help="Cobra a sus clientes un porcentaje adicional (2%, 0.5% o 1% según el caso) como adelanto del IGV."
            description="Cobra percepción a clientes"
            :disabled="!canWrite"
          />
          <FormCheckbox
            v-model="draft.isDetractionAgent"
            label="Sujeto a detracciones (SPOT)"
            help="Marque si la empresa compra o vende bienes y servicios sujetos al SPOT (ej. arrendamiento 10%, servicios empresariales 12%, construcción 4%) por montos mayores a S/ 700."
            description="Opera con bienes o servicios del SPOT"
            :disabled="!canWrite"
          />
          <FormCheckbox
            v-model="draft.sireObligated"
            label="Obligado a SIRE"
            help="Los obligados llevan el Registro de Ventas (RVIE) y de Compras (RCE) en SIRE, aceptando o reemplazando la propuesta de SUNAT. Si lo marca, no se generan los PLE 14.1 y 8.1."
            description="Registros de ventas y compras en SIRE"
            :disabled="!canWrite"
          />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Moneda y ejercicio" subtitle="Datos generales de la contabilidad">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormSelect
            v-model="draft.currencyCode"
            label="Moneda funcional"
            help="Moneda en la que se llevan los libros. En Perú es el sol; las operaciones en dólares se convierten con el tipo de cambio."
            :options="currencyOptions"
            :disabled="!canWrite"
          />
          <FormSelect
            :model-value="draft.fiscalYearStartMonth"
            label="Inicio del ejercicio"
            help="En Perú el ejercicio fiscal va de enero a diciembre."
            :options="monthOptions"
            :disabled="!canWrite"
            @update:model-value="draft.fiscalYearStartMonth = Number($event) || 1"
          />
          <FormSelect
            :model-value="draft.amountDecimals"
            label="Decimales en importes"
            :options="decimalsOptions"
            :disabled="!canWrite"
            @update:model-value="draft.amountDecimals = Number($event) || 2"
          />
        </div>
      </FormSectionCard>
    </div>

    <aside class="space-y-6 xl:sticky xl:top-24">
      <FormSectionCard
        title="Parámetros vigentes"
        :subtitle="taxParams ? `Al ${formatContabilidadDate(taxParams.params.date)}` : 'Hoy'"
        help="Valores legales que usa el sistema en la fecha de hoy. Se actualizan solos cada año según la tabla tributaria."
      >
        <p v-if="loadingParams" class="text-sm text-gray-500 dark:text-gray-400">Cargando…</p>
        <p v-else-if="paramsError || !taxParams" class="text-sm text-gray-500 dark:text-gray-400">
          No se pudieron consultar los parámetros vigentes.
        </p>
        <dl v-else class="space-y-3 text-sm">
          <div class="flex items-center justify-between gap-3">
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">
              UIT {{ taxParams.params.uitYear }}
              <HelpTooltip
                :size="12"
                text="Unidad Impositiva Tributaria. Sirve para los topes de libros, regímenes y multas."
              />
            </dt>
            <dd class="font-medium tabular-nums text-gray-800 dark:text-white/90">
              S/ {{ formatAmount(taxParams.params.uit) }}
              <span v-if="taxParams.params.uitIsProvisional" class="text-theme-xs text-warning-600">(provisional)</span>
            </dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">IGV + IPM aplicado</dt>
            <dd class="font-medium tabular-nums text-gray-800 dark:text-white/90">
              {{ taxParams.params.igv.igvPercent }}% + {{ taxParams.params.igv.ipmPercent }}% =
              {{ taxParams.params.igv.totalPercent }}%
            </dd>
          </div>
          <div
            v-if="taxParams.params.standardIgv.totalPercent !== taxParams.params.igv.totalPercent"
            class="flex items-center justify-between gap-3"
          >
            <dt class="text-gray-500 dark:text-gray-400">Tasa general</dt>
            <dd class="tabular-nums text-gray-800 dark:text-white/90">{{ taxParams.params.standardIgv.totalPercent }}%</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Modo</dt>
            <dd class="text-right text-gray-800 dark:text-white/90">
              {{ taxParams.igvRateModeLabels[taxParams.igvRateMode] ?? 'Tasa legal vigente' }}
            </dd>
          </div>
        </dl>
      </FormSectionCard>

      <div
        v-if="canWrite"
        class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
      >
        <BaseButton type="submit" variant="primary" icon="lucide:save" block :loading="saving" loading-text="Guardando...">
          Guardar parámetros
        </BaseButton>
        <p class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
          Los cambios aplican a los documentos que registre desde ahora.
        </p>
      </div>
    </aside>
  </form>
</template>
