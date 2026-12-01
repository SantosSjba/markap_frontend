<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ProduccionDocumentsTable from '../../../documentos/presentation/components/ProduccionDocumentsTable.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionWorkOrderDetail, useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import {
  clampPercent,
  deviationClass,
  formatPercentSigned,
  isWorkOrderOpen,
  pendingStagesCount,
} from '../../domain/work-order-rules'
import { formatDate, WO_KIND_LABELS, WO_PRIORITY_LABELS } from '../labels'
import ProduccionOtResumenTab from '../components/ProduccionOtResumenTab.vue'
import ProduccionOtEtapasTab from '../components/ProduccionOtEtapasTab.vue'
import ProduccionOtMaterialesTab from '../components/ProduccionOtMaterialesTab.vue'
import ProduccionOtHorasTab from '../components/ProduccionOtHorasTab.vue'
import ProduccionOtGastosTab from '../components/ProduccionOtGastosTab.vue'
import ProduccionOtCostosTab from '../components/ProduccionOtCostosTab.vue'
import ProduccionOtCerrarModal from '../components/ProduccionOtCerrarModal.vue'
/**
 * Ficha de la OT: Resumen · Etapas · Materiales · Horas · Gastos · Costos · Documentos (`?tab=`),
 * con las acciones Iniciar / Cerrar / Cancelar. `?accion=cerrar|devolver` abre el modal correspondiente
 * (acciones lanzadas desde el listado).
 */

const { canWrite, canAdmin } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const TABS = [
  { id: 'resumen', label: 'Resumen', icon: 'lucide:layout-dashboard' },
  { id: 'etapas', label: 'Etapas', icon: 'lucide:workflow' },
  { id: 'materiales', label: 'Materiales', icon: 'lucide:layers' },
  { id: 'horas', label: 'Horas', icon: 'lucide:clock' },
  { id: 'gastos', label: 'Gastos', icon: 'lucide:coins' },
  { id: 'costos', label: 'Costos', icon: 'lucide:calculator' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (v: unknown): v is TabId => TABS.some((t) => t.id === v)
const activeTab = computed<TabId>({
  get: () => {
    const q = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
    return isTab(q) ? q : 'resumen'
  },
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})

const { data: wo, isLoading, isError } = useProduccionWorkOrderDetail(id)
const m = useWorkOrderMutations()

const status = computed(() => wo.value?.status)
const isOpen = computed(() => (status.value ? isWorkOrderOpen(status.value) : false))
const pendingStages = computed(() => (wo.value ? pendingStagesCount(wo.value.stages) : 0))
const summary = computed(() => wo.value?.costSummary)

const goList = () => router.push({ name: 'produccion-ordenes-trabajo' })
const goOrder = (oid: string) => router.push({ name: 'produccion-ventas-pedido-detalle', params: { id: oid } })

// ── Acciones ──────────────────────────────────────────────────────────────
async function doStart() {
  const ok = await markapAlert.confirm({
    title: '¿Iniciar la producción?',
    text: 'La OT pasa a En proceso y arranca la primera etapa. Desde ahí se registran consumos, horas y gastos.',
    confirmText: 'Iniciar',
  })
  if (!ok) return
  try {
    await m.start.mutateAsync(id.value)
  } catch {
    void 0
  }
}

const closeOpen = ref(false)
const returnOpen = ref(false)
function doClose() {
  if (pendingStages.value > 0) {
    void markapAlert.warning(
      `Completa todas las etapas antes de cerrar (${pendingStages.value} pendiente(s)).`,
      'Etapas pendientes',
    )
    activeTab.value = 'etapas'
    return
  }
  closeOpen.value = true
}

async function doCancel() {
  const o = wo.value
  if (!o) return
  const ok = await markapAlert.confirmDanger({
    title: `¿Cancelar ${o.code}?`,
    text: o.orderId
      ? 'El pedido vuelve a Confirmado y podrá generar una OT nueva. Los consumos no se revierten solos.'
      : 'Los consumos de material no se revierten solos.',
    confirmText: 'Cancelar OT',
    cancelText: 'Volver',
  })
  if (!ok) return
  try {
    const r = await m.cancel.mutateAsync(o.id)
    if (r.hasConsumptions) {
      const back = await markapAlert.confirm({
        title: 'OT cancelada',
        text: 'La OT tenía consumos de material. ¿Devolver materiales al almacén ahora?',
        icon: 'warning',
        confirmText: 'Devolver materiales',
        cancelText: 'Más tarde',
      })
      if (back) {
        activeTab.value = 'materiales'
        returnOpen.value = true
      }
    } else {
      void markapAlert.toast.success('OT cancelada')
    }
  } catch {
    void 0
  }
}

const deleting = ref(false)
async function doDelete() {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar la OT?',
    text: 'Solo se eliminan OT pendientes. Si viene de un pedido, el pedido vuelve a Confirmado.',
    confirmText: 'Eliminar',
  })
  if (!ok) return
  deleting.value = true
  try {
    await m.remove.mutateAsync(id.value)
    await goList()
  } catch {
    deleting.value = false
  }
}

// `?accion=` desde el listado (una vez cargada la OT y conocido el permiso de escritura, como `?new=1`)
watch(
  [() => route.query.accion, wo, canWrite],
  ([accion, d, write]) => {
    if (!accion || !d || !write) return
    const { accion: _a, ...rest } = route.query
    void _a
    void router.replace({ query: rest })
    if (accion === 'cerrar' && d.status === 'IN_PROGRESS') doClose()
    if (accion === 'devolver') {
      activeTab.value = 'materiales'
      returnOpen.value = true
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="wo?.code ?? 'Orden de trabajo'"
      :subtitle="wo ? (wo.kind === 'STOCK' ? `OT de stock · prioridad ${WO_PRIORITY_LABELS[wo.priority].toLowerCase()}` : `${wo.clientName ?? 'Cliente'} · prioridad ${WO_PRIORITY_LABELS[wo.priority].toLowerCase()}`) : undefined"
      back
      @back="goList"
    >
      <template #badges>
        <template v-if="wo">
          <ProduccionStatusBadge kind="workOrder" :status="wo.status" />
          <Badge :variant="wo.kind === 'STOCK' ? 'warning' : 'neutral'">{{ WO_KIND_LABELS[wo.kind] }}</Badge>
          <Badge v-if="wo.isOverdue" variant="error">Atrasada</Badge>
        </template>
      </template>
      <template #actions>
        <div v-if="wo" class="flex flex-wrap gap-2">
          <BaseButton v-if="wo.orderId" variant="outline" icon="lucide:shopping-bag" @click="goOrder(wo.orderId)">{{ wo.orderCode }}</BaseButton>
          <template v-if="canWrite">
            <BaseButton v-if="status === 'PENDING'" variant="primary" icon="lucide:play" :loading="m.start.isPending.value" @click="doStart">
              Iniciar
            </BaseButton>
            <BaseButton
              v-if="status === 'IN_PROGRESS'"
              variant="primary"
              icon="lucide:flag"
              :title="pendingStages > 0 ? `${pendingStages} etapa(s) pendiente(s)` : undefined"
              @click="doClose"
            >
              Cerrar
            </BaseButton>
            <BaseButton v-if="isOpen" variant="outline" icon="lucide:circle-x" :loading="m.cancel.isPending.value" @click="doCancel">Cancelar</BaseButton>
          </template>
          <BaseButton v-if="status === 'PENDING' && canAdmin" variant="danger" :loading="m.remove.isPending.value" @click="doDelete">Eliminar</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading || deleting" class="py-24" />
    <p v-else-if="isError || !wo" class="py-16 text-center text-sm text-gray-500">No se encontró la orden de trabajo.</p>

    <template v-else>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard
          compact
          title="Avance"
          help="Porcentaje de etapas de la OT marcadas como terminadas."
          :value="`${clampPercent(wo.progressPercent).toFixed(0)} %`"
          :subtitle="wo.status === 'IN_PROGRESS' ? (wo.currentStageLabel ?? 'Etapas completas') : `compromiso ${formatDate(wo.dueAt)}`"
        >
          <template #icon><AppIcon icon="lucide:gauge" :size="20" /></template>
        </StatsCard>
        <StatsCard compact :title="`Estimado (${baseCurrency})`" help="Costo calculado antes de fabricar: materiales, mano de obra y gastos. No cambia aunque cambien los precios." :value="format(summary?.estimated.total)" :subtitle="wo.kind === 'ORDER' ? 'congelado del pedido' : 'costeo al crear'">
          <template #icon><AppIcon icon="lucide:calculator" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          :title="`Real (${baseCurrency})`"
          help="Lo gastado de verdad: materiales consumidos, horas registradas y gastos de esta OT."
          :value="format(summary?.actual.total)"
          :subtitle="`${summary?.counts.consumptions ?? 0} consumos · ${summary?.counts.laborLogs ?? 0} reg. de horas · ${summary?.counts.expenses ?? 0} gastos`"
        >
          <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Desviación" help="Real menos estimado. Positivo: costó más de lo previsto; negativo: costó menos." :value="formatPercentSigned(summary?.deviationPercent)" :subtitle="format(summary?.deviation.total)">
          <template #icon><AppIcon icon="lucide:scale" :size="20" :class="deviationClass(summary?.deviation.total)" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <ProduccionOtResumenTab v-if="activeTab === 'resumen'" :work-order="wo" :can-write="canWrite" />
      <ProduccionOtEtapasTab v-else-if="activeTab === 'etapas'" :work-order="wo" :can-write="canWrite" @close="doClose" />
      <ProduccionOtMaterialesTab v-else-if="activeTab === 'materiales'" v-model:return-open="returnOpen" :work-order="wo" :can-write="canWrite" />
      <ProduccionOtHorasTab v-else-if="activeTab === 'horas'" :work-order="wo" :can-write="canWrite" />
      <ProduccionOtGastosTab v-else-if="activeTab === 'gastos'" :work-order="wo" :can-write="canWrite" />
      <ProduccionOtCostosTab v-else-if="activeTab === 'costos'" :work-order="wo" />
      <ProduccionDocumentsTable v-else :fixed="{ workOrderId: wo.id }" />

      <ProduccionOtCerrarModal v-model:open="closeOpen" :work-order="wo" />
    </template>
  </div>
</template>
