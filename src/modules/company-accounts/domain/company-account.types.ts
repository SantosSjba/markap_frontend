/** Aplicaciones que registran cuentas de la empresa (cada una tiene su propia lista) */
export type CompanyAccountsAppSlug = 'alquileres' | 'ventas'

export type CompanyAccountKind = 'BANK_ACCOUNT' | 'DIGITAL_WALLET' | 'CASH'
export type BankAccountType = 'SAVINGS' | 'CHECKING'

export interface CompanyAccountInstitution {
  code: string
  name: string
  kind: CompanyAccountKind
}

export interface CompanyAccountCatalog {
  kinds: CompanyAccountKind[]
  accountTypes: BankAccountType[]
  institutions: CompanyAccountInstitution[]
}

export interface CompanyAccount {
  id: string
  kind: CompanyAccountKind
  institutionCode: string
  institutionName: string | null
  institutionDisplayName: string
  accountType: BankAccountType | null
  currency: string
  accountNumber: string | null
  cci: string | null
  holderName: string
  holderDocument: string | null
  alias: string | null
  notes: string | null
  isActive: boolean
  /** Texto para reconocerla en selectores y reportes */
  label: string
  /** Pagos registrados con esta cuenta */
  usageCount: number
}

export interface CompanyAccountPayload {
  kind: CompanyAccountKind
  institutionCode: string
  institutionName?: string | null
  accountType?: BankAccountType | null
  currency: string
  accountNumber?: string | null
  cci?: string | null
  holderName: string
  holderDocument?: string | null
  alias?: string | null
  notes?: string | null
  isActive?: boolean
}

/** Cuenta vinculada a un pago (como la devuelven comisiones y reportes) */
export interface CompanyAccountSummary {
  id: string
  kind: CompanyAccountKind | string
  label: string
  currency: string
}

/** Total de pagos de una cuenta en una moneda; accountId null = sin cuenta registrada */
export interface CompanyAccountTotal {
  accountId: string | null
  label: string
  currency: string
  count: number
  amount: number
}

/** Códigos «otro» del catálogo: se escribe el nombre de la entidad */
export const OTHER_INSTITUTION_CODES = ['OTHER_BANK', 'OTHER_WALLET'] as const

export const COMPANY_ACCOUNT_KIND_OPTIONS: {
  value: CompanyAccountKind
  label: string
  description: string
  icon: string
}[] = [
  {
    value: 'BANK_ACCOUNT',
    label: 'Cuenta bancaria',
    description: 'Bancos y cajas: número de cuenta y CCI',
    icon: 'lucide:landmark',
  },
  {
    value: 'DIGITAL_WALLET',
    label: 'Billetera digital',
    description: 'Yape, Plin…: celular asociado',
    icon: 'lucide:smartphone',
  },
  {
    value: 'CASH',
    label: 'Caja / efectivo',
    description: 'Dinero recibido o pagado en efectivo',
    icon: 'lucide:wallet',
  },
]

export const BANK_ACCOUNT_TYPE_OPTIONS: { value: BankAccountType; label: string }[] = [
  { value: 'SAVINGS', label: 'Ahorros' },
  { value: 'CHECKING', label: 'Corriente' },
]

export function companyAccountKindLabel(kind: string): string {
  return COMPANY_ACCOUNT_KIND_OPTIONS.find((o) => o.value === kind)?.label ?? kind
}

export function companyAccountKindIcon(kind: string): string {
  return COMPANY_ACCOUNT_KIND_OPTIONS.find((o) => o.value === kind)?.icon ?? 'lucide:wallet'
}

export function bankAccountTypeLabel(type: string | null): string {
  return BANK_ACCOUNT_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? ''
}
