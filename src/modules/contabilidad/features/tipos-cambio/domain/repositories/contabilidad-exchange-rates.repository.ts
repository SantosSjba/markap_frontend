import type {
  ContabilidadExchangeRateDTO,
  ListExchangeRatesParams,
  ResolveExchangeRateParams,
  ResolvedExchangeRateDTO,
  UpsertExchangeRateBody,
} from '../exchange-rate.types'
export interface ContabilidadExchangeRatesRepository {
  listRates(params?: ListExchangeRatesParams): Promise<{ rates: ContabilidadExchangeRateDTO[] }>
  upsertRate(body: UpsertExchangeRateBody): Promise<ContabilidadExchangeRateDTO>
  /** Elimina un TC (auditado). Los documentos ya registrados conservan su TC. */
  deleteRate(id: string): Promise<{ deleted: boolean; id: string }>
  /** TC de una fecha (o el último publicado) según la naturaleza de la operación. */
  resolveRate(params: ResolveExchangeRateParams): Promise<ResolvedExchangeRateDTO>
}
