<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ProduccionDocumentsTable from '../../../documentos/presentation/components/ProduccionDocumentsTable.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatDateTime, toCalendarDateString } from '@shared/utils/formatters'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import {
  useOpenProduccionQuotationPdf,
  useProduccionQuotationDetail,
  useProduccionQuotationVersions,
  useQuotationMutations,
} from '../composables/useProduccionSales'
import { formatDate } from '../labels'
import { quotationBaseCode } from '../../domain/quotation-rules'
import type { QuotationHeaderPayload } from '../../domain/sales.types'
import ProduccionCotizacionForm from '../components/ProduccionCotizacionForm.vue'
import ProduccionCotizacionLineas from '../components/ProduccionCotizacionLineas.vue'
/** Ficha de la cotización: Líneas · Resumen · Documentos · Historial (`?tab=`), con las acciones de estado. */

const { canWrite, canAdmin } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()
const openPdf = useOpenProduccionQuotationPdf()
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const TABS = [
  { id: 'lineas', label: 'Líneas', icon: 'lucide:list' },
  { id: 'resumen', label: 'Resumen', icon: 'lucide:layout-dashboard' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
  { id: 'historial', label: 'Historial', icon: 'lucide:history' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (v: unknown): v is TabId => TABS.some((t) => t.id === v)
const activeTab = computed<TabId>({
  get: () => {
    const q = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
    return isTab(q) ? q : 'lineas'
  },
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})

const { data: quotation, isLoading, isError } = useProduccionQuotationDetail(id)
const m = useQuotationMutations()

const status = computed(() => quotation.value?.status)
const isDraft = computed(() => status.value === 'DRAFT')
const editable = computed(() => isDraft.value && canWrite.value)
const canSend = computed(() => isDraft.value && (quotation.value?.lines.length ?? 0) > 0)
const canAcceptOrReject = computed(() => status.value === 'SENT')
const canNewVersion = computed(() => ['SENT', 'EXPIRED', 'REJECTED'].includes(status.value ?? ''))
const canConvert = computed(() => status.value === 'ACCEPTED' && !quotation.value?.orderId)

const goList = () => router.push({ name: 'produccion-ventas-cotizaciones' })
const goOrder = (orderId: string) => router.push({ name: 'produccion-ventas-pedido-detalle', params: { id: orderId } })
const goQuotation = (qid: string, tab?: TabId) =>
  router.push({ name: 'produccion-ventas-cotizacion-detalle', params: { id: qid }, query: tab ? { tab } : {} })

// ── KPIs ──────────────────────────────────────────────────────────────────
const daysLeft = computed(() => {
  const v = quotation.value?.validUntil
  if (!v) return null
  const today = Date.parse(`${toCalendarDateString()}T00:00:00Z`)
  return Math.round((Date.parse(`${v.slice(0, 10)}T00:00:00Z`) - today) / 86_400_000)
})
const validitySubtitle = computed(() => {
  if (quotation.value?.isExpired) return 'vencida'
  const d = daysLeft.value
  if (d == null || !['DRAFT', 'SENT'].includes(status.value ?? '')) return undefined
  return d === 0 ? 'vence hoy' : d > 0 ? `quedan ${d} días` : `venció hace ${-d} días`
})
const marginPercent = computed(() => {
  const q = quotation.value
  if (!q || q.estimatedMargin == null) return null
  const rate = q.currency === baseCurrency.value ? 1 : q.exchangeRate
  const subtotalBase = rate ? q.totals.subtotal * rate : 0
  return subtotalBase > 0 ? (q.estimatedMargin / subtotalBase) * 100 : null
})

// ── Acciones ──────────────────────────────────────────────────────────────
async function doSend() {
  const ok = await markapAlert.confirm({
    title: '¿Marcar como enviada?',
    text: 'Después de enviarla ya no se podrán editar las líneas; para cambiarla se crea una nueva versión.',
    confirmText: 'Enviar',
  })
  if (!ok) return
  try {
    await m.send.mutateAsync(id.value)
    void markapAlert.toast.success('Cotización enviada')
  } catch {
    void 0
  }
}

const acceptOpen = ref(false)
const acceptCreateOrder = ref(true)
function openAccept() {
  acceptCreateOrder.value = true
  acceptOpen.value = true
}
async function doAccept() {
  try {
    const r = await m.accept.mutateAsync({ id: id.value, createOrder: acceptCreateOrder.value })
    acceptOpen.value = false
    if (r.order) {
      void markapAlert.toast.success('Cotización aceptada', `Pedido ${r.order.code} creado`)
      void goOrder(r.order.id)
    } else {
      void markapAlert.toast.success('Cotización aceptada')
    }
  } catch {
    void 0
  }
}

const rejectOpen = ref(false)
const rejectReason = ref('')
const rejectSubmitted = ref(false)
const rejectError = computed(() =>
  rejectSubmitted.value && rejectReason.value.trim().length < 3 ? 'Indique el motivo (mínimo 3 caracteres)' : '',
)
function openReject() {
  rejectReason.value = ''
  rejectSubmitted.value = false
  rejectOpen.value = true
}
async function doReject() {
  rejectSubmitted.value = true
  if (rejectReason.value.trim().length < 3) return
  try {
    await m.reject.mutateAsync({ id: id.value, reason: rejectReason.value.trim() })
    rejectOpen.value = false
    void markapAlert.toast.success('Cotización rechazada')
  } catch {
    void 0
  }
}

async function doNewVersion() {
  const ok = await markapAlert.confirm({
    title: '¿Crear nueva versión?',
    text: 'Se copiarán las líneas (y las fichas a medida) en un borrador nuevo con vigencia renovada.',
    confirmText: 'Crear versión',
  })
  if (!ok) return
  try {
    const created = await m.newVersion.mutateAsync(id.value)
    void markapAlert.toast.success(`Versión ${created.code} creada`)
    void goQuotation(created.id, 'lineas')
  } catch {
    void 0
  }
}

async function doConvert() {
  try {
    const order = await m.convertToOrder.mutateAsync(id.value)
    void markapAlert.toast.success(`Pedido ${order.code} creado`)
    void goOrder(order.id)
  } catch {
    void 0
  }
}

const deleting = ref(false)
async function doDelete() {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar borrador?',
    text: 'Se borran la cotización, sus líneas y las fichas a medida que nadie más use.',
    confirmText: 'Eliminar',
  })
  if (!ok) return
  deleting.value = true
  try {
    await m.remove.mutateAsync(id.value)
    void markapAlert.toast.success('Cotización eliminada')
    await goList()
  } catch {
    deleting.value = false
  }
}

// ── Resumen ───────────────────────────────────────────────────────────────
const formId = `produccion-cotizacion-edit-${useId()}`
const headerForm = ref<InstanceType<typeof ProduccionCotizacionForm> | null>(null)
async function saveHeader(payload: QuotationHeaderPayload) {
  const q = quotation.value
  if (!q) return
  const moneyChanged =
    (payload.currency ?? q.currency) !== q.currency || (payload.exchangeRate ?? null) !== (q.exchangeRate ?? null)
  if (moneyChanged && q.lines.length) {
    const ok = await markapAlert.confirm({
      title: '¿Cambiar moneda o tipo de cambio?',
      text: 'Los precios de las líneas no se convierten: revíselos después de guardar.',
      confirmText: 'Guardar',
    })
    if (!ok) return
  }
  try {
    await m.update.mutateAsync({ id: id.value, payload })
    void markapAlert.toast.success('Cotización guardada')
    // Lo guardado pasa a ser la base del formulario (ya no hay cambios pendientes)
    await nextTick()
    headerForm.value?.reset()
  } catch {
    void 0
  }
}

// ── Historial (versiones de la misma cotización) ──────────────────────────
const baseCode = computed(() => (quotation.value ? quotationBaseCode(quotation.value.code) : ''))
const versionsEnabled = computed(() => !!quotation.value && activeTab.value === 'historial')
const { data: versionsRes, isFetching: loadingVersions } = useProduccionQuotationVersions(
  computed(() => quotation.value?.id ?? ''),
  versionsEnabled,
)
const versions = computed(() => versionsRes.value ?? [])
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="quotation?.code ?? 'Cotización'"
      :subtitle="quotation ? `${quotation.clientName} · ${quotation.currency}` : undefined"
      back
      @back="goList"
    >
      <template #badges>
        <template v-if="quotation">
          <Badge v-if="quotation.version > 1" variant="primary">V{{ quotation.version }}</Badge>
          <ProduccionStatusBadge kind="quotation" :status="quotation.status" />
        </template>
      </template>
      <template #actions>
        <div v-if="quotation" class="flex flex-wrap gap-2">
          <BaseButton variant="outline" icon="lucide:file-down" @click="openPdf(id)">PDF</BaseButton>
          <template v-if="canWrite">
            <BaseButton v-if="isDraft" variant="primary" icon="lucide:send" :disabled="!canSend" :title="canSend ? undefined : 'Agregue al menos una línea'" :loading="m.send.isPending.value" @click="doSend">
              Enviar
            </BaseButton>
            <BaseButton v-if="canAcceptOrReject" variant="primary" icon="lucide:circle-check" @click="openAccept">Aceptar</BaseButton>
            <BaseButton v-if="canAcceptOrReject" variant="outline" icon="lucide:circle-x" @click="openReject">Rechazar</BaseButton>
            <BaseButton v-if="canNewVersion" :variant="status === 'SENT' ? 'outline' : 'primary'" icon="lucide:copy-plus" :loading="m.newVersion.isPending.value" @click="doNewVersion">
              Nueva versión
            </BaseButton>
            <BaseButton v-if="canConvert" variant="primary" icon="lucide:shopping-bag" :loading="m.convertToOrder.isPending.value" @click="doConvert">Crear pedido</BaseButton>
          </template>
          <BaseButton v-if="quotation.orderId" variant="outline" icon="lucide:shopping-bag" @click="goOrder(quotation.orderId)">
            Ver pedido{{ quotation.orderCode ? ` ${quotation.orderCode}` : '' }}
          </BaseButton>
          <BaseButton v-if="isDraft && canAdmin" variant="danger" :loading="m.remove.isPending.value" @click="doDelete">Eliminar</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading || deleting" class="py-24" />
    <p v-else-if="isError || !quotation" class="py-16 text-center text-sm text-gray-500">No se encontró la cotización.</p>

    <template v-else>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard compact title="Total" :value="format(quotation.totals.total, quotation.currency)" :subtitle="quotation.igvEnabled ? `incluye IGV ${quotation.igvPercent} %` : 'sin IGV'">
          <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Adelanto sugerido" help="Porcentaje del total que se sugiere pedir como adelanto al aceptar." :value="format(quotation.totals.suggestedDeposit, quotation.currency)" :subtitle="`${quotation.depositPercent} % del total`">
          <template #icon><AppIcon icon="lucide:hand-coins" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Margen estimado"
          help="Subtotal sin IGV (en moneda base) menos el costo estimado de los muebles. Sale «—» si falta costo o tipo de cambio."
          :value="quotation.estimatedMargin == null ? '—' : format(quotation.estimatedMargin, baseCurrency)"
          :subtitle="quotation.estimatedMargin == null ? (quotation.currency !== baseCurrency && !quotation.exchangeRate ? 'falta tipo de cambio' : 'sin costeo completo') : marginPercent != null ? `${marginPercent.toFixed(1)} % del subtotal` : undefined"
        >
          <template #icon><AppIcon icon="lucide:trending-up" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Vigencia" help="Fecha hasta la que vale la cotización. Pasada esa fecha, una cotización enviada queda vencida." :value="formatDate(quotation.validUntil)" :subtitle="validitySubtitle">
          <template #icon>
            <AppIcon icon="lucide:calendar-clock" :size="20" :class="quotation.isExpired ? 'text-error-500' : ''" />
          </template>
        </StatsCard>
      </div>

      <div
        v-if="!isDraft"
        class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 dark:border-gray-800 dark:bg-white/3 dark:text-gray-300"
      >
        <AppIcon icon="lucide:lock" :size="16" />
        <span>
          Edición bloqueada: crea una nueva versión.
          <template v-if="quotation.status === 'REJECTED' && quotation.rejectionReason"> Motivo del rechazo: «{{ quotation.rejectionReason }}».</template>
          <template v-if="quotation.isExpired"> La vigencia venció el {{ formatDate(quotation.validUntil) }}.</template>
        </span>
        <BaseButton v-if="canWrite && canNewVersion" variant="link" size="sm" class="ml-auto" @click="doNewVersion">Nueva versión</BaseButton>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <ProduccionCotizacionLineas v-if="activeTab === 'lineas'" :quotation="quotation" :editable="editable" />

      <div v-else-if="activeTab === 'resumen'" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div class="space-y-6 xl:col-span-2">
          <ProduccionCotizacionForm
            ref="headerForm"
            variant="inline"
            :initial="quotation"
            :form-id="formId"
            :readonly="!isDraft"
            :can-write="canWrite"
            :submitting="m.update.isPending.value"
            @submit="saveHeader"
          />
          <div v-if="editable" class="flex justify-end">
            <BaseButton type="submit" :form="formId" variant="primary" icon="lucide:save" class="w-full sm:w-auto" :loading="m.update.isPending.value">Guardar cambios</BaseButton>
          </div>
        </div>
        <FormSectionCard title="Seguimiento" subtitle="Fechas y documentos relacionados" class="xl:sticky xl:top-24">
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-gray-500">Creada</dt><dd>{{ formatDateTime(quotation.createdAt) }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-gray-500">Enviada</dt><dd>{{ quotation.sentAt ? formatDateTime(quotation.sentAt) : '—' }}</dd></div>
            <div v-if="quotation.acceptedAt" class="flex justify-between gap-3"><dt class="text-gray-500">Aceptada</dt><dd>{{ formatDateTime(quotation.acceptedAt) }}</dd></div>
            <div v-if="quotation.rejectedAt" class="flex justify-between gap-3"><dt class="text-gray-500">Rechazada</dt><dd>{{ formatDateTime(quotation.rejectedAt) }}</dd></div>
            <div v-if="quotation.rejectionReason"><dt class="text-gray-500">Motivo</dt><dd class="mt-0.5">{{ quotation.rejectionReason }}</dd></div>
            <div v-if="quotation.parentQuotationId" class="flex justify-between gap-3">
              <dt class="text-gray-500">Versión anterior</dt>
              <dd><BaseButton variant="link" size="sm" @click="goQuotation(quotation.parentQuotationId)">{{ quotation.parentQuotationCode ?? 'Ver' }}</BaseButton></dd>
            </div>
            <div v-if="quotation.orderId" class="flex justify-between gap-3">
              <dt class="text-gray-500">Pedido</dt>
              <dd><BaseButton variant="link" size="sm" @click="goOrder(quotation.orderId)">{{ quotation.orderCode ?? 'Ver pedido' }}</BaseButton></dd>
            </div>
            <div v-if="quotation.legacyCode" class="flex justify-between gap-3"><dt class="flex items-center gap-1 text-gray-500">Código anterior <HelpTooltip :size="13" width="w-64" text="Código que tenía la cotización en el sistema anterior, para buscarla en registros antiguos." /></dt><dd>{{ quotation.legacyCode }}</dd></div>
          </dl>
        </FormSectionCard>
      </div>

      <ProduccionDocumentsTable v-else-if="activeTab === 'documentos'" :fixed="{ quotationId: quotation.id }" />

      <BaseCard v-else padding="none" class="block overflow-hidden">
        <div class="border-b border-gray-200 px-4 py-3 dark:border-gray-800">
          <p class="flex items-center gap-1 text-sm font-semibold text-gray-800 dark:text-white/90">
            Versiones de {{ baseCode }}
            <HelpTooltip :size="13" width="w-64" text="Una cotización enviada no se edita: para cambiarla se crea una versión nueva (V2, V3…) con sus líneas copiadas. Al aceptar una, las demás abiertas quedan como reemplazadas." />
          </p>
        </div>
        <LoadingState v-if="loadingVersions && !versions.length" class="py-10" />
        <p v-else-if="!versions.length" class="px-4 py-8 text-center text-sm text-gray-500">Sin otras versiones.</p>
        <ul v-else class="divide-y divide-gray-100 dark:divide-gray-800">
          <li
            v-for="v in versions"
            :key="v.id"
            class="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
            :class="v.id === quotation.id ? 'bg-brand-50/60 dark:bg-brand-500/10' : ''"
          >
            <button type="button" class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90" :disabled="v.id === quotation.id" @click="goQuotation(v.id)">
              {{ v.code }}
            </button>
            <Badge variant="neutral">V{{ v.version }}</Badge>
            <ProduccionStatusBadge kind="quotation" :status="v.status" />
            <span v-if="v.id === quotation.id" class="text-xs text-gray-500">(esta)</span>
            <Badge v-else-if="v.isCurrent" variant="primary">Vigente</Badge>
            <span class="ml-auto whitespace-nowrap tabular-nums">{{ format(v.total, v.currency) }}</span>
            <span class="w-40 text-right text-xs text-gray-500">{{ formatDateTime(v.createdAt) }}</span>
          </li>
        </ul>
      </BaseCard>
    </template>

    <BaseModal v-model="acceptOpen" title="Aceptar cotización" size="sm">
      <div class="space-y-3 text-sm">
        <p class="text-gray-600 dark:text-gray-400">
          Se congelará el costo estimado de cada línea. Las demás versiones abiertas de esta cotización se marcarán como reemplazadas.
        </p>
        <FormCheckbox
          v-model="acceptCreateOrder"
          label="Crear pedido"
          description="Con las mismas líneas, condiciones y adelanto sugerido"
          help="Si lo desmarca, la cotización queda aceptada sin pedido y podrá crearlo después con «Crear pedido»."
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="acceptOpen = false">Cancelar</BaseButton>
          <BaseButton variant="primary" icon="lucide:circle-check" :loading="m.accept.isPending.value" @click="doAccept">Aceptar cotización</BaseButton>
        </div>
      </template>
    </BaseModal>

    <BaseModal v-model="rejectOpen" title="Rechazar cotización" size="sm">
      <FormTextarea
        v-model="rejectReason"
        label="Motivo del rechazo"
        help="Queda registrado en la cotización. Si el cliente reconsidera, puede crear una nueva versión."
        required
        :rows="3"
        placeholder="Ej. El cliente eligió otro proveedor"
        :error="rejectError"
      />
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="rejectOpen = false">Cancelar</BaseButton>
          <BaseButton variant="danger" icon="lucide:circle-x" :loading="m.reject.isPending.value" @click="doReject">Rechazar</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
