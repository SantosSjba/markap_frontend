export const CONTABILIDAD_JOURNAL_TEMPLATES_APP_SLUG = 'contabilidad'

export interface ContabilidadJournalTemplateLineDTO {
  id: string
  lineNumber: number
  accountId: string
  accountCode: string
  accountName: string
  defaultDebit: string
  defaultCredit: string
  costCenterId: string | null
  costCenterCode: string | null
  costCenterName?: string | null
  description: string | null
}

export interface ContabilidadJournalTemplateDTO {
  id: string
  name: string
  description: string | null
  isActive: boolean
  lines: ContabilidadJournalTemplateLineDTO[]
  createdAt: string
  updatedAt: string
}

export interface JournalTemplateLineInput {
  /** Obligatorio en el backend (orden de la línea, desde 1). */
  lineNumber: number
  accountId: string
  defaultDebit?: number | string
  defaultCredit?: number | string
  costCenterId?: string | null
  description?: string | null
}

export interface CreateJournalTemplateBody {
  name: string
  description?: string | null
  isActive?: boolean
  lines: JournalTemplateLineInput[]
}

export interface UpdateJournalTemplateBody {
  name?: string
  description?: string | null
  isActive?: boolean
  lines?: JournalTemplateLineInput[]
}

export interface JournalTemplateLineFormRow {
  key: string
  accountId: string
  defaultDebit: string | number
  defaultCredit: string | number
  costCenterId: string
  description: string
}

export function newJournalTemplateLineRow(): JournalTemplateLineFormRow {
  return {
    key: crypto.randomUUID(),
    accountId: '',
    defaultDebit: '',
    defaultCredit: '',
    costCenterId: '',
    description: '',
  }
}

export function linesFromTemplate(
  template: ContabilidadJournalTemplateDTO,
): JournalTemplateLineFormRow[] {
  if (!template.lines.length) return [newJournalTemplateLineRow(), newJournalTemplateLineRow()]
  return template.lines.map((line) => ({
    key: line.id,
    accountId: line.accountId,
    defaultDebit: Number(line.defaultDebit) > 0 ? line.defaultDebit : '',
    defaultCredit: Number(line.defaultCredit) > 0 ? line.defaultCredit : '',
    costCenterId: line.costCenterId ?? '',
    description: line.description ?? '',
  }))
}

export interface ApplyJournalTemplateResultDTO {
  templateId: string
  templateName: string
  description: string
  lines: {
    lineNumber: number
    accountId: string
    accountCode: string
    accountName: string
    debit: string
    credit: string
    costCenterId: string | null
    description: string | null
  }[]
}

/** Importe sugerido de la plantilla: vacío → 0; acepta coma decimal y separador de miles. */
export function templateAmount(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : 0
  const n = Number(value.trim().replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0
}

export function templateTotals(lines: JournalTemplateLineFormRow[]) {
  const debit = lines.reduce((s, l) => s + templateAmount(l.defaultDebit), 0)
  const credit = lines.reduce((s, l) => s + templateAmount(l.defaultCredit), 0)
  return { debit: Math.round(debit * 100) / 100, credit: Math.round(credit * 100) / 100 }
}

export function linesToBody(lines: JournalTemplateLineFormRow[]): JournalTemplateLineInput[] {
  return lines
    .filter((line) => line.accountId)
    .map((line, index) => ({
      lineNumber: index + 1,
      accountId: line.accountId,
      defaultDebit: templateAmount(line.defaultDebit),
      defaultCredit: templateAmount(line.defaultCredit),
      costCenterId: line.costCenterId || null,
      description: line.description.trim() || null,
    }))
}
