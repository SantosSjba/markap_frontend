export const ARQUITECTURA_DOCUMENT_NAV = [
  { segment: 'contratos', docType: 'CONTRATO' as const, label: 'Contratos', singular: 'Contrato', icon: 'lucide:file-signature' },
  { segment: 'planos', docType: 'PLANO' as const, label: 'Planos', singular: 'Plano', icon: 'lucide:drafting-compass' },
  { segment: 'renders', docType: 'RENDER' as const, label: 'Renders', singular: 'Render', icon: 'lucide:image' },
  { segment: 'memoria-descriptiva', docType: 'MEMORIA_DESCRIPTIVA' as const, label: 'Memorias descriptivas', singular: 'Memoria descriptiva', icon: 'lucide:file-text' },
  { segment: 'facturas', docType: 'FACTURA' as const, label: 'Facturas', singular: 'Factura', icon: 'lucide:receipt' },
  { segment: 'actas', docType: 'ACTA' as const, label: 'Actas', singular: 'Acta', icon: 'lucide:clipboard-check' },
] as const

export const DOCUMENT_TYPE_FORM_OPTIONS = ARQUITECTURA_DOCUMENT_NAV.map((item) => ({
  value: item.docType,
  label: item.singular,
}))

export const DOCUMENT_TYPE_LABELS = Object.fromEntries(
  ARQUITECTURA_DOCUMENT_NAV.map((i) => [i.docType, i.singular]),
) as Record<(typeof ARQUITECTURA_DOCUMENT_NAV)[number]['docType'], string>

/** Tipos de documento válidos (el filtro `?type=` de la vista y los redirects viejos). */
export function isArquitecturaDocumentType(value: unknown): value is (typeof ARQUITECTURA_DOCUMENT_NAV)[number]['docType'] {
  return ARQUITECTURA_DOCUMENT_NAV.some((n) => n.docType === value)
}
