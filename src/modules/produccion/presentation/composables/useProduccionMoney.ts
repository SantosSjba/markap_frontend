import { computed, type ComputedRef } from 'vue'
import type { CurrencyCode } from '@shared/utils/money'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { useProduccionConfigBootstrap } from '../../features/configuracion/presentation/composables/useProduccionConfig'

export interface ProduccionMoney {
  format(amount: number | null | undefined, currency?: CurrencyCode | null): string
  baseCurrency: ComputedRef<CurrencyCode>
}

/** Formatea montos con la moneda del documento o, si no se indica, la moneda base de Producción. */
export function useProduccionMoney(): ProduccionMoney {
  const { data } = useProduccionConfigBootstrap()
  const catalog = useCurrencyCatalog()
  const baseCurrency = computed<CurrencyCode>(() => data.value?.settings.baseCurrency ?? 'PEN')
  function format(amount: number | null | undefined, currency?: CurrencyCode | null): string {
    return catalog.format(amount, currency ?? baseCurrency.value)
  }
  return { format, baseCurrency }
}
