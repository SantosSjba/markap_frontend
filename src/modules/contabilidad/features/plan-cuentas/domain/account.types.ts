import { CONTABILIDAD_APP_SLUG } from '../../../config/app.constants'
export const CONTABILIDAD_ACCOUNTS_APP_SLUG = CONTABILIDAD_APP_SLUG

export interface ContabilidadAccountDTO {
  id: string
  parentId: string | null
  code: string
  name: string
  level: number
  accountType: string
  isMovement: boolean
  isActive: boolean
  isSystem: boolean
  sortOrder: number
  /** Tiene líneas contabilizadas: código, tipo y condición de movimiento quedan congelados. */
  hasMovements: boolean
  /** Versión del plan de cuentas a la que pertenece (PCGE_2019). */
  chartVersion: string
  /** Cuenta 9x de destino para gastos 6x (asiento de destino del cierre anual). */
  analyticalDestinationCode?: string | null
  children?: ContabilidadAccountDTO[]
}

export interface ContabilidadChartVersionDTO {
  code: string
  label: string
  legalBasis: string
  mandatoryFrom: string | null
  isActive: boolean
  isAvailable: boolean
}

export interface ContabilidadAccountsTreeResponse {
  tree: ContabilidadAccountDTO[]
  flat: ContabilidadAccountDTO[]
  accountTypeLabels: Record<string, string>
  /** Versión activa del plan de cuentas. */
  chartVersion: string
  chartVersions: ContabilidadChartVersionDTO[]
}

/** GET contabilidad-accounts/pcge-classes: clases importables y versión del catálogo. */
export interface ContabilidadPcgeClassesResponse {
  classes: ContabilidadPcgeClassMeta[]
  chartVersion: string
  chartVersions: ContabilidadChartVersionDTO[]
}

export const CONTABILIDAD_ACCOUNT_TYPE = {
  ASSET: 'ASSET',
  LIABILITY: 'LIABILITY',
  EQUITY: 'EQUITY',
  INCOME: 'INCOME',
  EXPENSE: 'EXPENSE',
  ANALYTICAL: 'ANALYTICAL',
  RESULT: 'RESULT',
  MEMO: 'MEMO',
} as const

export const CONTABILIDAD_ACCOUNT_TYPE_LABELS: Record<string, string> = {
  ASSET: 'Activo',
  LIABILITY: 'Pasivo',
  EQUITY: 'Patrimonio',
  INCOME: 'Ingreso',
  EXPENSE: 'Gasto',
  ANALYTICAL: 'Analítica (costos y gastos por función)',
  RESULT: 'Determinación del resultado',
  MEMO: 'Cuenta de orden',
}

export const CONTABILIDAD_ACCOUNT_TYPE_OPTIONS = Object.entries(CONTABILIDAD_ACCOUNT_TYPE_LABELS).map(
  ([value, label]) => ({ value, label }),
)

export const CONTABILIDAD_CHART_VERSION_LABELS: Record<string, string> = {
  PCGE_2019: 'PCGE 2019',
  PCGE_2026: 'PCGE 2026',
}

export function chartVersionLabel(code?: string | null): string {
  if (!code) return 'PCGE 2019'
  return CONTABILIDAD_CHART_VERSION_LABELS[code] ?? code.replace(/_/g, ' ')
}

/** Naturaleza del saldo según el tipo de cuenta. */
export function accountNatureLabel(type: string): string {
  switch (type) {
    case 'ASSET':
    case 'EXPENSE':
    case 'ANALYTICAL':
      return 'Deudora'
    case 'LIABILITY':
    case 'EQUITY':
    case 'INCOME':
      return 'Acreedora'
    case 'RESULT':
      return 'Según resultado'
    default:
      return 'Deudora o acreedora'
  }
}

/** Nombre del nivel PCGE (1 = cuenta de 2 dígitos). */
export const CONTABILIDAD_ACCOUNT_LEVEL_LABELS: Record<number, string> = {
  1: 'Cuenta',
  2: 'Subcuenta',
  3: 'Divisionaria',
  4: 'Subdivisionaria',
}

export function accountLevelLabel(level: number): string {
  return CONTABILIDAD_ACCOUNT_LEVEL_LABELS[level] ?? `Nivel ${level}`
}

export interface CreateContabilidadAccountBody {
  parentId: string
  code: string
  name: string
  /** Opcional: se hereda de la cuenta padre. */
  accountType?: string
  isMovement: boolean
  sortOrder?: number
  analyticalDestinationCode?: string | null
}

export interface UpdateContabilidadAccountBody {
  code?: string
  name?: string
  accountType?: string
  isMovement?: boolean
  sortOrder?: number
  isActive?: boolean
  analyticalDestinationCode?: string | null
}

export interface ContabilidadPcgeClassMeta {
  class: number
  label: string
  accountCount: number
}

export interface ImportPcgeResult {
  classes: number[]
  created: number
  skipped: number
  pendingParent: number
  totalInCatalog: number
}
