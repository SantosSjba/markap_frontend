/** Empresa (RUC) que lleva el módulo contable, tal como la devuelve el backend. */
export interface ContabilidadLegalEntityDTO {
  id: string
  /** Código interno corto (MAIN, HOLDING…). */
  code: string
  ruc: string
  legalName: string
  tradeName: string | null
  fiscalAddress: string
  district: string
  province: string
  department: string
  /** Código INEI de 6 dígitos (vacío si no se indicó). */
  ubigeoCode: string
  isDefault: boolean
  isActive: boolean
}

/** Alta de empresa (POST contabilidad-legal-entities). El RUC se valida con el dígito verificador. */
export interface CreateContabilidadLegalEntityBody {
  code: string
  ruc: string
  legalName: string
  tradeName?: string | null
  fiscalAddress?: string
  district?: string
  province?: string
  department?: string
  ubigeoCode?: string
  isDefault?: boolean
}

/** Edición parcial (PATCH contabilidad-legal-entities/:id). */
export type UpdateContabilidadLegalEntityBody = Partial<CreateContabilidadLegalEntityBody> & {
  isActive?: boolean
}

/** Código interno: 2 a 12 caracteres (letras, números, guion o guion bajo). */
export const LEGAL_ENTITY_CODE_PATTERN = /^[A-Z0-9_-]{2,12}$/
