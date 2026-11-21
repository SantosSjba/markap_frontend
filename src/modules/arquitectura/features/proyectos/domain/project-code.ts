import {
  joinCodeParts,
  normalizeCodePart,
  suggestSurname,
} from '@shared/domain/descriptive-code'

/** Operación con la que empiezan los códigos de Arquitectura (como `VENTA-…` y `ALQUILER-…`). */
export const PROJECT_CODE_OPERATION = 'PROYECTO'

/** Abreviatura de cada tipo de proyecto dentro del código (una sola palabra). */
export const PROJECT_TYPE_CODE_ABBREVIATIONS: Readonly<Record<string, string>> = {
  RESIDENTIAL: 'RESIDENCIAL',
  COMMERCIAL: 'COMERCIAL',
  INSTITUTIONAL: 'INSTITUCIONAL',
  MIXED_USE: 'MIXTO',
  URBAN: 'URBANO',
}

export interface ArquitecturaProjectCodeParts {
  year: number
  /** Código del tipo de proyecto (`MIXED_USE`); en el código va su abreviatura (`MIXTO`) */
  typeCode?: string | null
  district?: string | null
  clientSurname?: string | null
}

/**
 * Código sugerido del proyecto (`PROYECTO-2026-RESIDENCIAL-CAYMA-TORRES`). Las partes vacías se
 * omiten para mostrar la vista previa mientras se llena el formulario; el backend agrega el
 * sufijo `-2`, `-3` si el código ya existe.
 */
export function buildArquitecturaProjectCode(parts: ArquitecturaProjectCodeParts): string {
  return joinCodeParts([
    PROJECT_CODE_OPERATION,
    String(parts.year),
    PROJECT_TYPE_CODE_ABBREVIATIONS[parts.typeCode ?? ''] ?? '',
    normalizeCodePart(parts.district),
    normalizeCodePart(parts.clientSurname),
  ])
}

/** Apellido del cliente para el código (paterno en personas, primera palabra en empresas). */
export function suggestClientSurname(fullName: string, documentNumber?: string | null): string {
  return suggestSurname(fullName, documentNumber)
}
