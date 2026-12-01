/** Fecha de Producción (un solo helper del módulo). */
export {
  formatProduccionDate as formatDate,
  formatProduccionDateTime as formatDateTime,
} from '../../../presentation/utils/produccion-dates'
import { produccionStatusOptions } from '../../../presentation/constants/produccion-statuses'

export const PO_STATUS_OPTIONS = produccionStatusOptions('purchaseOrder')
