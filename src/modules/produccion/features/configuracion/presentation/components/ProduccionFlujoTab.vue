<script setup lang="ts">
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import type { ProduccionStatusKind } from '../../../../presentation/constants/produccion-statuses'

/** Flujo del negocio: paso a paso de un pedido de mueble, con sus estados y enlaces a cada pantalla. */
interface Step {
  title: string
  icon: string
  to: string
  linkLabel: string
  detail: string
  states?: { kind: ProduccionStatusKind; status: string }[]
}

const steps: Step[] = [
  { title: 'Cliente', icon: 'lucide:users', to: '/produccion/clientes', linkLabel: 'Clientes', detail: 'Se registra el cliente (persona o empresa). Su apellido o razón social forma parte de los códigos de cotización, pedido y entrega.' },
  {
    title: 'Cotización', icon: 'lucide:file-text', to: '/produccion/ventas/cotizaciones', linkLabel: 'Cotizaciones',
    detail: 'Muebles del catálogo o a medida con precio sugerido según costo y utilidad. Tiene vigencia en días y puede ir en soles, dólares o euros.',
    states: [{ kind: 'quotation', status: 'DRAFT' }, { kind: 'quotation', status: 'SENT' }, { kind: 'quotation', status: 'ACCEPTED' }, { kind: 'quotation', status: 'REJECTED' }, { kind: 'quotation', status: 'EXPIRED' }],
  },
  {
    title: 'Pedido y adelanto', icon: 'lucide:shopping-bag', to: '/produccion/ventas/pedidos', linkLabel: 'Pedidos',
    detail: 'Al aceptar la cotización nace el pedido. Se cobra el adelanto (% por defecto en Parametrización) y el saldo queda pendiente hasta la entrega.',
    states: [{ kind: 'order', status: 'PENDING' }, { kind: 'order', status: 'CONFIRMED' }, { kind: 'order', status: 'IN_PRODUCTION' }, { kind: 'order', status: 'READY' }, { kind: 'order', status: 'DELIVERED' }],
  },
  {
    title: 'Materiales y compras', icon: 'lucide:shopping-cart', to: '/produccion/compras/ordenes', linkLabel: 'Órdenes de compra',
    detail: 'Se reservan materiales del almacén y lo que falta se compra a proveedores. Las recepciones, totales o parciales, ingresan al inventario.',
    states: [{ kind: 'purchaseOrder', status: 'DRAFT' }, { kind: 'purchaseOrder', status: 'SENT' }, { kind: 'purchaseOrder', status: 'PARTIAL' }, { kind: 'purchaseOrder', status: 'RECEIVED' }],
  },
  {
    title: 'Orden de trabajo', icon: 'lucide:hammer', to: '/produccion/taller/ordenes', linkLabel: 'Órdenes de trabajo',
    detail: 'El taller fabrica por etapas (configurables), registra horas y consume materiales. También hay OT de stock sin pedido.',
    states: [{ kind: 'workOrder', status: 'PENDING' }, { kind: 'workOrder', status: 'IN_PROGRESS' }, { kind: 'workOrder', status: 'COMPLETED' }],
  },
  {
    title: 'Entrega y saldo', icon: 'lucide:truck', to: '/produccion/ventas/entregas', linkLabel: 'Entregas',
    detail: 'Se entrega total o parcialmente y se cobra el saldo. Al completar lo pedido y pagado, el pedido queda entregado.',
    states: [{ kind: 'delivery', status: 'SCHEDULED' }, { kind: 'delivery', status: 'DELIVERED' }, { kind: 'payment', status: 'PAID' }],
  },
]
</script>

<template>
  <FormSectionCard title="Paso a paso de un pedido" subtitle="Cada paso enlaza a su pantalla" icon="lucide:route" show-icon>
    <ol class="relative space-y-5">
      <li v-for="(s, i) in steps" :key="s.title" class="relative flex gap-4">
        <div class="flex flex-col items-center">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/12 dark:text-brand-400">
            <AppIcon :icon="s.icon" :size="17" />
          </span>
          <span v-if="i < steps.length - 1" class="mt-1 w-px flex-1 bg-gray-200 dark:bg-gray-800" />
        </div>
        <div class="min-w-0 flex-1 pb-1">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-medium text-gray-800 dark:text-white/90">
              <span class="mr-1 text-theme-xs text-gray-400">{{ i + 1 }}.</span>{{ s.title }}
            </p>
            <BaseButton :to="s.to" variant="ghost" size="sm" icon="lucide:arrow-up-right">{{ s.linkLabel }}</BaseButton>
          </div>
          <p class="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{{ s.detail }}</p>
          <div v-if="s.states" class="mt-2 flex flex-wrap gap-1.5">
            <ProduccionStatusBadge v-for="st in s.states" :key="st.kind + st.status" :kind="st.kind" :status="st.status" />
          </div>
        </div>
      </li>
    </ol>
  </FormSectionCard>
</template>
