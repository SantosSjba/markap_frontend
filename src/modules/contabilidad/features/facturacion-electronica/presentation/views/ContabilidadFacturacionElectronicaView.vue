<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { formatDateTime } from '@shared/utils/formatters'
import { isSecretsKeyMissing } from '../../../declaraciones-sol/domain/sol.rules'
import { SECRETS_KEY_MISSING_MESSAGE } from '../../../declaraciones-sol/presentation/composables/useContabilidadSol'
import {
  cpeEmissionMode,
  cpeProviderCapabilities,
  requiresNewProviderToken,
  validateProviderEnvironment,
  validateProviderUrl,
} from '../../domain/cpe.rules'
import { CPE_PROVIDER, CPE_PROVIDER_OPTIONS, type CpeConnectionTestResult } from '../../domain/cpe.types'
import {
  useContabilidadCpeProviderConfig,
  useContabilidadSaveCpeProviderConfig,
  useContabilidadTestCpeConnection,
} from '../composables/useContabilidadCpe'
import { useContabilidadActiveLegalEntity } from '../../../../presentation/composables/useContabilidadActiveLegalEntity'

const { canAdmin } = useApplicationAccess('contabilidad')
const { data, isLoading } = useContabilidadCpeProviderConfig()
const config = computed(() => data.value?.config ?? null)
const providers = computed(() => data.value?.providers)
const { entities } = useContabilidadActiveLegalEntity()
/** Razón social de la empresa emisora (no el código interno «MAIN»). */
const entityName = computed(() => {
  const c = config.value
  if (!c) return '—'
  const e = entities.value.find((x) => x.id === c.legalEntityId || x.ruc === c.legalEntityRuc)
  return e?.legalName || e?.tradeName || 'Empresa'
})
const save = useContabilidadSaveCpeProviderConfig()
const testConnection = useContabilidadTestCpeConnection()

const form = reactive({
  providerCode: 'MOCK' as string,
  environment: 'SANDBOX' as 'SANDBOX' | 'PRODUCTION',
  apiBaseUrl: '',
  apiToken: '',
  emissionMode: 'MANUAL' as 'AUTO' | 'MANUAL',
  detractionAccount: '',
  isActive: true,
})
const submitted = ref(false)
const secretsKeyMissing = ref(false)
const testResult = ref<CpeConnectionTestResult | null>(null)

watch(
  config,
  (c) => {
    if (!c) return
    form.providerCode = c.providerCode
    form.environment = c.useSandbox ? 'SANDBOX' : 'PRODUCTION'
    form.apiBaseUrl = c.apiBaseUrl ?? ''
    form.apiToken = ''
    form.emissionMode = c.autoEmitOnCreate ? 'AUTO' : 'MANUAL'
    form.detractionAccount = c.detractionAccount ?? ''
    form.isActive = c.isActive
  },
  { immediate: true },
)

const isMock = computed(() => form.providerCode === CPE_PROVIDER.MOCK)
const isNubefact = computed(() => form.providerCode === CPE_PROVIDER.NUBEFACT)
const capabilities = computed(() => cpeProviderCapabilities(providers.value, form.providerCode))
const integratedCodes = computed(() => new Set((providers.value ?? []).map((p) => p.code)))
const providerOptions = computed(() =>
  CPE_PROVIDER_OPTIONS.map((o) => ({
    value: o.value,
    label: o.label,
    description: o.description,
    icon: o.icon,
    // Sin lista del backend solo se ofrece el simulador.
    disabled: providers.value ? !integratedCodes.value.has(o.value) : o.value !== CPE_PROVIDER.MOCK,
  })),
)
const environmentOptions = computed(() => [
  {
    value: 'SANDBOX',
    label: 'Pruebas',
    description: isMock.value
      ? 'El simulador arma el comprobante sin enviarlo.'
      : 'Ambiente de pruebas (demo) del proveedor: los comprobantes no tienen validez tributaria.',
    icon: 'lucide:flask-conical',
  },
  {
    value: 'PRODUCTION',
    label: 'Producción',
    description: isMock.value ? 'No disponible con el simulador.' : 'Los comprobantes se envían a SUNAT y tienen validez.',
    icon: 'lucide:rocket',
    disabled: isMock.value,
  },
])
const emissionOptions = [
  {
    value: 'MANUAL',
    label: 'Manual',
    description: 'La venta se registra y se envía después con «Emitir».',
    icon: 'lucide:hand',
  },
  {
    value: 'AUTO',
    label: 'Automático',
    description: 'Al registrar la venta se envía al proveedor. Si el envío falla, la venta queda registrada.',
    icon: 'lucide:zap',
  },
]
watch(isMock, (mock) => {
  if (mock) form.environment = 'SANDBOX'
})
// Cambiar proveedor, ambiente o credenciales invalida el resultado de la prueba.
watch(
  () => [form.providerCode, form.environment, form.apiBaseUrl, form.apiToken],
  () => {
    testResult.value = null
  },
)

const reentry = computed(() => Boolean(config.value?.secretReentryRequired))
const needsToken = computed(() =>
  requiresNewProviderToken(config.value, {
    providerCode: form.providerCode,
    useSandbox: form.environment === 'SANDBOX',
  }),
)
const errors = computed(() => ({
  environment: validateProviderEnvironment(form.providerCode, form.environment === 'SANDBOX'),
  apiBaseUrl: capabilities.value.requiresCredentials && !isMock.value ? validateProviderUrl(form.apiBaseUrl) : '',
  apiToken:
    capabilities.value.requiresCredentials && needsToken.value && !form.apiToken.trim()
      ? config.value && config.value.providerCode === form.providerCode && config.value.hasApiToken && !reentry.value
        ? 'Ingrese el TOKEN del nuevo ambiente: el de pruebas no sirve en producción (y viceversa)'
        : 'Ingrese el TOKEN del proveedor'
      : '',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function onSubmit() {
  submitted.value = true
  secretsKeyMissing.value = false
  if (!canAdmin.value || Object.values(errors.value).some(Boolean)) return
  try {
    await save.mutateAsync({
      providerCode: form.providerCode,
      apiBaseUrl: isMock.value ? (config.value?.apiBaseUrl ?? null) : form.apiBaseUrl.trim() || null,
      apiToken: form.apiToken.trim() || undefined,
      useSandbox: form.environment === 'SANDBOX',
      isActive: form.isActive,
      autoEmitOnCreate: form.emissionMode === 'AUTO',
      detractionAccount: form.detractionAccount.trim() || null,
    })
    form.apiToken = ''
    submitted.value = false
  } catch (e) {
    secretsKeyMissing.value = isSecretsKeyMissing(e)
  }
}

async function onTestConnection() {
  testResult.value = null
  if (capabilities.value.requiresCredentials && errors.value.apiBaseUrl) {
    submitted.value = true
    return
  }
  testResult.value = await testConnection.mutateAsync({
    providerCode: form.providerCode,
    apiBaseUrl: isMock.value ? undefined : form.apiBaseUrl.trim() || null,
    apiToken: form.apiToken.trim() || undefined,
    useSandbox: form.environment === 'SANDBOX',
  })
}

const savedMode = computed(() => (config.value ? cpeEmissionMode(config.value) : 'SIMULATED'))
const providerLabel = computed(() =>
  config.value ? (CPE_PROVIDER_OPTIONS.find((o) => o.value === config.value!.providerCode)?.label ?? 'Proveedor') : '—',
)
const lastTest = computed(() => {
  const c = config.value
  if (!c?.lastTestAt) return null
  return { ok: Boolean(c.lastTestOk), message: c.lastTestMessage ?? '', at: c.lastTestAt }
})

const rutaHelp =
  'Dirección única de su cuenta Nubefact para enviar comprobantes. Ingrese a nubefact.com con su usuario, abra el menú «API (Integración)» y copie la «RUTA» (empieza con https://api.nubefact.com/api/v1/…). La cuenta de pruebas (demo) y la de producción tienen RUTA distinta.'
const tokenHelp =
  'Clave secreta que autoriza a MARKAP a emitir con su cuenta. Está en el mismo menú «API (Integración)» de Nubefact, debajo de la RUTA. Use el TOKEN del mismo ambiente que la RUTA. Se guarda cifrado y nunca vuelve a mostrarse; déjelo en blanco para conservar el guardado.'
const genericUrlHelp = 'Dirección del servicio de envío que indica el proveedor para el ambiente elegido.'
const genericTokenHelp =
  'Credencial que entrega el proveedor. Se guarda cifrada y nunca vuelve a mostrarse; déjela en blanco para conservar la guardada.'

const pageHelp = [
  { term: 'OSE / PSE', text: 'Operador o proveedor autorizado por SUNAT que firma, valida y envía los comprobantes electrónicos (UBL 2.1).' },
  { term: 'Simulado', text: 'El simulador de MARKAP arma el XML pero no lo envía: sirve para probar, nunca tiene validez ante SUNAT.' },
  { term: 'Nubefact', text: 'Con Nubefact las boletas se envían una por una (Nubefact arma el resumen diario) y las bajas de facturas y boletas se comunican desde el registro de comprobantes.' },
  { term: 'Plazos', text: 'Facturas y sus notas: 3 días desde el día siguiente a la emisión. Boletas: hasta el 7.º día. Bajas: 7 días; luego, nota de crédito.' },
]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader title="Facturación electrónica" subtitle="Proveedor de envío de comprobantes a SUNAT" :help-items="pageHelp">
      <template #actions>
        <BaseButton variant="outline" icon="lucide:list-checks" class="w-full sm:w-auto" :to="{ name: 'contabilidad-cpe-log' }">
          Registro de comprobantes
        </BaseButton>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading" />
    <template v-else-if="config">
      <BaseAlert v-if="savedMode === 'SIMULATED'" type="warning" title="Modo simulado — no se envía a SUNAT">
        Los comprobantes «emitidos» quedan con estado «Simulado» y no tienen validez tributaria. Cuando la empresa
        contrate un OSE/PSE, elija el proveedor, ingrese sus credenciales y pruebe la conexión.
      </BaseAlert>
      <BaseAlert v-else-if="savedMode === 'REAL_TEST'" type="info" :title="`${providerLabel} — ambiente de pruebas`">
        Los comprobantes se envían al ambiente de pruebas del proveedor: el flujo es real, pero no tienen validez ante
        SUNAT. Cambie a «Producción» con las credenciales de producción para emitir de verdad.
      </BaseAlert>
      <BaseAlert v-else type="success" :title="`Emisión real con ${providerLabel}`">
        Los comprobantes se envían a SUNAT y tienen validez tributaria.
      </BaseAlert>
      <BaseAlert v-if="reentry" type="warning" title="Vuelva a ingresar el TOKEN del proveedor">
        Al activar el cifrado se eliminó el token guardado anteriormente (no estaba cifrado). Un administrador debe
        ingresarlo de nuevo.
      </BaseAlert>

      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatsCard compact title="Proveedor" :value="providerLabel" help="Quién firma y envía los comprobantes a SUNAT. «Simulado» no envía nada.">
          <template #icon><AppIcon icon="lucide:server" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Ambiente" :value="config.useSandbox ? 'Pruebas' : 'Producción'" help="En pruebas nada tiene validez tributaria.">
          <template #icon><AppIcon icon="lucide:flask-conical" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Conexión"
          :value="config.providerCode === 'MOCK' ? 'No aplica' : lastTest ? (lastTest.ok ? 'Correcta' : 'Con error') : 'Sin probar'"
          :subtitle="lastTest ? formatDateTime(lastTest.at) : undefined"
          help="Resultado del último «Probar conexión» con las credenciales guardadas."
        >
          <template #icon><AppIcon icon="lucide:plug-zap" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Envío" :value="config.autoEmitOnCreate ? 'Automático' : 'Manual'" :subtitle="config.isActive ? `RUC ${config.legalEntityRuc}` : 'Inactivo'" help="Automático: se envía al registrar la venta. Manual: con el botón «Emitir». Si la emisión está inactiva no se envía nada.">
          <template #icon><AppIcon icon="lucide:send" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseAlert v-if="!canAdmin" type="info" title="Solo administradores">
        La configuración del proveedor y su token solo la modifica un administrador de Contabilidad.
      </BaseAlert>

      <form v-else class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="onSubmit">
        <div class="space-y-6 xl:col-span-2">
          <BaseAlert v-if="secretsKeyMissing" type="error" title="No se puede cifrar el token">{{ SECRETS_KEY_MISSING_MESSAGE }}</BaseAlert>
          <FormSectionCard title="Proveedor" subtitle="Quién envía los comprobantes a SUNAT">
            <div class="space-y-4">
              <OptionCardGroup
                v-model="form.providerCode"
                :options="providerOptions"
                label="Proveedor"
                help="OSE/PSE contratado por la empresa. «Simulado» solo arma el XML para pruebas y no envía nada. Los proveedores marcados como «Próximamente» aún no están integrados."
              />
              <OptionCardGroup
                v-model="form.environment"
                :options="environmentOptions"
                label="Ambiente"
                :error="err('environment')"
                help="Pruebas: cuenta demo del proveedor, sin validez. Producción: los comprobantes valen ante SUNAT. Cada ambiente tiene su propia RUTA y TOKEN. El simulador solo funciona en pruebas."
              />
            </div>
          </FormSectionCard>

          <FormSectionCard
            v-if="!isMock"
            title="Conexión"
            :subtitle="isNubefact ? 'RUTA y TOKEN de su cuenta Nubefact' : 'Datos que entrega el proveedor'"
          >
            <div class="grid grid-cols-1 gap-4">
              <FormInput
                v-model="form.apiBaseUrl"
                type="url"
                :label="isNubefact ? 'RUTA' : 'URL del servicio'"
                :error="err('apiBaseUrl')"
                placeholder="https://api.nubefact.com/api/v1/…"
                autocomplete="off"
                :help="isNubefact ? rutaHelp : genericUrlHelp"
              />
              <FormInput
                v-model="form.apiToken"
                type="password"
                :label="isNubefact ? 'TOKEN' : 'Token'"
                autocomplete="new-password"
                :error="err('apiToken')"
                :placeholder="
                  config.hasApiToken && !reentry && !needsToken
                    ? `Guardado (${config.apiTokenHint ?? '••••••••'})`
                    : 'Ingrese el TOKEN'
                "
                :help="isNubefact ? tokenHelp : genericTokenHelp"
              />
              <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
                <BaseButton
                  type="button"
                  variant="outline"
                  icon="lucide:plug-zap"
                  class="w-full sm:w-auto"
                  :loading="testConnection.isPending.value"
                  loading-text="Probando..."
                  @click="onTestConnection"
                >
                  Probar conexión
                </BaseButton>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  Hace una consulta de prueba al proveedor; no emite ningún comprobante. Si no escribe un TOKEN, usa el guardado.
                </p>
              </div>
              <BaseAlert v-if="testResult" :type="testResult.ok ? 'success' : 'error'" :title="testResult.ok ? 'Conexión correcta' : 'No se pudo conectar'">
                {{ testResult.mensaje }}
              </BaseAlert>
            </div>
          </FormSectionCard>

          <FormSectionCard title="Emisión" subtitle="Cuándo se envían los comprobantes de venta">
            <div class="space-y-4">
              <OptionCardGroup
                v-model="form.emissionMode"
                :options="emissionOptions"
                label="Envío de comprobantes"
                help="Automático: al registrar una factura o boleta se envía al proveedor. Manual: se envía desde la venta con «Emitir». Las notas de crédito y débito se emiten desde el registro de comprobantes."
              />
              <FormInput
                v-model="form.detractionAccount"
                label="Cuenta de detracciones (Banco de la Nación)"
                placeholder="Ej.: 00-000-123456"
                autocomplete="off"
                :help="
                  isNubefact
                    ? 'Se informa en las facturas sujetas a detracción. Nubefact usa además la cuenta registrada en su panel: verifique que coincidan.'
                    : 'Se informa en las facturas sujetas a detracción (operación 1001).'
                "
              />
            </div>
          </FormSectionCard>
        </div>
        <aside class="space-y-4 xl:sticky xl:top-24">
          <BaseCard class="block">
            <h3 class="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Resumen</h3>
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between gap-2">
                <dt class="text-gray-600 dark:text-gray-300">Empresa emisora</dt>
                <dd class="text-right">{{ entityName }} · <span class="font-mono">RUC {{ config.legalEntityRuc }}</span></dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="text-gray-600 dark:text-gray-300">Envío</dt>
                <dd>
                  <Badge :variant="isMock ? 'warning' : form.environment === 'SANDBOX' ? 'info' : 'success'">
                    {{ isMock ? 'Simulado' : form.environment === 'SANDBOX' ? 'Real · pruebas' : 'Real · producción' }}
                  </Badge>
                </dd>
              </div>
              <div v-if="lastTest" class="flex justify-between gap-2">
                <dt class="text-gray-600 dark:text-gray-300">Última prueba</dt>
                <dd class="text-right">
                  <Badge :variant="lastTest.ok ? 'success' : 'error'">{{ lastTest.ok ? 'Correcta' : 'Con error' }}</Badge>
                </dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="text-gray-600 dark:text-gray-300">Actualizado</dt>
                <dd>{{ formatDateTime(config.updatedAt) }}</dd>
              </div>
            </dl>
            <div class="mt-4">
              <FormCheckbox v-model="form.isActive" label="Emisión activa" help="Desactívela para impedir emisiones sin borrar la configuración." />
            </div>
          </BaseCard>
          <BaseButton type="submit" variant="primary" block icon="lucide:save" :loading="save.isPending.value" loading-text="Guardando...">
            Guardar configuración
          </BaseButton>
        </aside>
      </form>
    </template>
  </div>
</template>
