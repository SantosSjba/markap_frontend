<script setup lang="ts">
import { computed } from 'vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { formatMoney } from '@shared/utils/money'
import type { Pdt621Package } from '../../domain/sol.types'

/** Resumen legible del paquete PDT 621: IGV, renta (pago a cuenta) y declaraciones aparte. */
const props = defineProps<{ pkg: Pdt621Package }>()

const pen = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === '' ? '—' : formatMoney(Number(v), 'PEN')

const igvRows = computed(() => {
  const i = props.pkg.igv ?? {}
  return [
    { label: 'Débito fiscal', box: '101', value: i.debitoFiscal, help: 'IGV + IPM de las ventas gravadas.' },
    { label: 'Crédito fiscal', box: '108', value: i.creditoFiscal, help: 'IGV + IPM de compras con derecho a crédito.' },
    { label: 'Saldo a favor del periodo anterior', box: '145', value: i.saldoFavorPeriodoAnterior, help: 'Crédito no usado el mes anterior.' },
    { label: 'IGV propio por pagar', box: '', value: i.igvPropioPorPagar, help: 'Antes de aplicar percepciones y retenciones sufridas.' },
    { label: 'Percepciones aplicadas', box: '171', value: i.percepcionesAplicadas, help: 'Percepciones sufridas (anteriores + del periodo) usadas este mes.' },
    { label: 'Retenciones aplicadas', box: '179', value: i.retencionesAplicadas, help: 'Retenciones sufridas usadas este mes.' },
    { label: 'IGV a pagar', box: '', value: i.igvAPagar, help: 'Importe a pagar por IGV + IPM.' },
    { label: 'Saldo a favor para el siguiente periodo', box: '', value: i.saldoFavorSiguientePeriodo, help: 'Pasa como saldo a favor anterior al mes siguiente.' },
  ]
})
const renta = computed(() => props.pkg.renta ?? null)
const aparte = computed(() => props.pkg.declaracionesAparte ?? {})
</script>

<template>
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
    <BaseCard class="block">
      <h3 class="mb-3 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
        IGV
        <HelpTooltip text="Las casillas son referenciales: antes de transcribir, compare cada una con el Formulario Virtual 621 vigente." />
      </h3>
      <dl class="space-y-2 text-sm">
        <div v-for="row in igvRows" :key="row.label" class="flex items-center justify-between gap-2">
          <dt class="inline-flex min-w-0 items-center gap-1 text-gray-600 dark:text-gray-300">
            <span v-if="row.box" class="font-mono text-xs text-gray-400">[{{ row.box }}]</span>
            {{ row.label }}
            <HelpTooltip :text="row.help" :size="13" />
          </dt>
          <dd class="shrink-0 font-mono tabular-nums">{{ pen(row.value) }}</dd>
        </div>
      </dl>
    </BaseCard>
    <div class="space-y-6">
      <BaseCard class="block">
        <h3 class="mb-3 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Renta — pago a cuenta
          <HelpTooltip text="Ingresos netos del mes (casilla 301) × tasa del régimen. En el RER es la cuota definitiva." />
        </h3>
        <dl v-if="renta" class="space-y-2 text-sm">
          <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300"><span class="font-mono text-xs text-gray-400">[301]</span> Ingresos netos</dt><dd class="font-mono">{{ pen(renta.ingresosNetosDelMes) }}</dd></div>
          <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Método</dt><dd>{{ renta.metodo ?? '—' }}</dd></div>
          <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Tasa</dt><dd class="font-mono">{{ renta.tasaPercent ?? '—' }}%</dd></div>
          <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Coeficiente</dt><dd class="font-mono">{{ renta.coeficiente ?? 'No aplica' }}</dd></div>
          <div class="flex justify-between gap-2 border-t border-gray-200 pt-2 font-semibold dark:border-gray-800"><dt>Pago a cuenta</dt><dd class="font-mono">{{ pen(renta.pagoACuenta) }}</dd></div>
        </dl>
        <p v-else class="text-sm text-gray-500 dark:text-gray-400">El paquete no trae datos de renta.</p>
      </BaseCard>
      <BaseCard class="block">
        <h3 class="mb-3 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Se declaran aparte
          <HelpTooltip text="Lo que la empresa retuvo o percibió como agente: no entra en el PDT 621 del IGV propio." />
        </h3>
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Retenciones IGV (PDT 626)</dt><dd class="font-mono">{{ pen(aparte.pdt626RetencionesIgvPracticadas) }}</dd></div>
          <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Percepciones (PDT 697)</dt><dd class="font-mono">{{ pen(aparte.pdt697PercepcionesPracticadas) }}</dd></div>
          <div class="flex justify-between gap-2"><dt class="text-gray-600 dark:text-gray-300">Retenciones de 4.ª categoría</dt><dd class="font-mono">{{ pen(aparte.retencionesRenta4taPracticadas) }}</dd></div>
        </dl>
      </BaseCard>
    </div>
  </div>
</template>
