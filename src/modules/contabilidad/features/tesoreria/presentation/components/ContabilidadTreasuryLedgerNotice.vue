<script setup lang="ts">
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { formatMoney } from '../../../../domain/currency'
import { hasLedgerDifference, TREASURY_LEDGER_HELP } from '../../domain/treasury-rules'
/** Aviso cuando el saldo de tesorería no coincide con el saldo contable (libro mayor). */

defineProps<{
  treasury: number
  ledger: number
  difference: number
  /** «el efectivo total», «el total en soles»… */
  treasuryLabel: string
}>()
</script>

<template>
  <BaseAlert v-if="hasLedgerDifference(difference)" type="warning" title="El saldo de tesorería no coincide con el contable">
    <span class="inline-flex flex-wrap items-center gap-1">
      Según el libro mayor el saldo es {{ formatMoney(ledger, 'PEN') }} y {{ treasuryLabel }} es {{ formatMoney(treasury, 'PEN') }}
      (diferencia {{ formatMoney(difference, 'PEN') }}): son movimientos registrados por asientos manuales sin movimiento de tesorería.
      <HelpTooltip title="Saldo contable" :text="TREASURY_LEDGER_HELP" :size="14" width="w-72" />
    </span>
  </BaseAlert>
</template>
