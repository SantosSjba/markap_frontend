export type ArquitecturaProjectType = 'RESIDENTIAL' | 'COMMERCIAL' | 'INSTITUTIONAL' | 'MIXED_USE' | 'URBAN'

export type ArquitecturaProjectLifecycleStatus =
  | 'DESIGN'
  | 'QUOTE'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'FINISHED'

export type ArquitecturaProjectStatus = ArquitecturaProjectLifecycleStatus | 'CANCELLED'

export interface ArquitecturaProjectClientRef {
  id: string
  fullName: string
  documentNumber: string
}

export interface ArquitecturaProjectAgentRef {
  id: string
  fullName: string
}

export interface ArquitecturaProjectDistrictRef {
  id: string
  name: string
  provinceId: string
  departmentId: string
}

export interface ArquitecturaProjectListItem {
  id: string
  code: string
  name: string
  projectType: ArquitecturaProjectType
  status: ArquitecturaProjectStatus
  progressPct: number
  interventionLevel: string | null
  currency: string
  estimatedBudget: number | null
  /** Total del presupuesto activo (hoja); null si el proyecto no tiene presupuesto con partidas */
  budgetTotal: number | null
  budgetCurrency: string | null
  budgetVersion: number | null
  /** Suma de cobros al cliente en estado pagado */
  paidTotal: number
  startDate: string | null
  estimatedEndDate: string | null
  district: ArquitecturaProjectDistrictRef | null
  client: ArquitecturaProjectClientRef
}

export interface ArquitecturaProjectMaterialDto {
  id: string
  name: string
  quantity: number | null
  unit: string | null
  estimatedCost: number | null
}

export interface ArquitecturaProjectDocumentDto {
  id: string
  docType: string
  title: string
  fileUrl: string | null
}

export interface ArquitecturaProjectPaymentDto {
  id: string
  paidAt: string
  amount: number
  concept: string
  paymentType?: string
  status: string
  /** null = moneda del presupuesto */
  currency: string | null
  exchangeRate: number | null
}

/** Tipos que se registran a mano (los cambios de etapa los anota el sistema) */
export type ArquitecturaManualActivityType = 'NOTE' | 'MEETING' | 'TASK' | 'OTHER'

export interface CreateArquitecturaProjectActivityPayload {
  activityType: ArquitecturaManualActivityType
  title: string
  description?: string | null
  /** ISO con hora */
  occurredAt: string
}

export interface ArquitecturaProjectActivityDto {
  id: string
  activityType: string
  title: string
  description: string | null
  occurredAt: string
}

export interface ArquitecturaProjectMilestoneDto {
  id: string
  title: string
  plannedDate: string
  completedAt: string | null
}

export interface ArquitecturaProjectDetail extends ArquitecturaProjectListItem {
  legacyCode: string | null
  addressLine: string | null
  city: string | null
  executionTimeNote: string | null
  exchangeRate: number | null
  defaultUtilityPct: number
  defaultOverheadPct: number
  defaultIgvPct: number
  areaSqm: number | null
  levelsCount: number | null
  environmentsNote: string | null
  designerAgent: ArquitecturaProjectAgentRef | null
  architectJrAgent: ArquitecturaProjectAgentRef | null
  architectSrAgent: ArquitecturaProjectAgentRef | null
  supervisorAgent: ArquitecturaProjectAgentRef | null
  commercialAgent: ArquitecturaProjectAgentRef | null
  estimatedBudget: number | null
  projectedCost: number | null
  expectedMargin: number | null
  materials: ArquitecturaProjectMaterialDto[]
  documents: ArquitecturaProjectDocumentDto[]
  payments: ArquitecturaProjectPaymentDto[]
  activities: ArquitecturaProjectActivityDto[]
  milestones: ArquitecturaProjectMilestoneDto[]
}

export interface ListArquitecturaProjectsParams {
  applicationSlug?: string
  page?: number
  limit?: number
  search?: string
  status?: ArquitecturaProjectStatus
  inProgressOnly?: boolean
  clientId?: string
  projectType?: ArquitecturaProjectType
  /** Responsable en cualquiera de los cinco roles */
  agentId?: string
}

export interface CurrencyAmount {
  currency: string
  amount: number
}

export interface ArquitecturaProjectStats {
  total: number
  byStatus: Record<ArquitecturaProjectStatus, number>
  createdThisMonth: number
  /** Presupuesto estimado de proyectos activos, por moneda */
  activeBudgetByCurrency: CurrencyAmount[]
}

export interface ListArquitecturaProjectsResponse {
  data: ArquitecturaProjectListItem[]
  total: number
  page: number
  limit: number
}

export interface CreateArquitecturaProjectPayload {
  applicationSlug?: string
  code: string
  name: string
  clientId: string
  projectType: ArquitecturaProjectType
  status: ArquitecturaProjectStatus
  addressLine?: string | null
  city?: string | null
  interventionLevel?: string | null
  executionTimeNote?: string | null
  currency?: string
  defaultUtilityPct?: number | null
  defaultIgvPct?: number | null
  defaultOverheadPct?: number | null
  exchangeRate?: number | null
  districtId?: string | null
  areaSqm?: number | null
  levelsCount?: number | null
  environmentsNote?: string | null
  startDate?: string | null
  estimatedEndDate?: string | null
  designerAgentId?: string | null
  architectJrAgentId?: string | null
  architectSrAgentId?: string | null
  supervisorAgentId?: string | null
  commercialAgentId?: string | null
  estimatedBudget?: number | null
  projectedCost?: number | null
  expectedMargin?: number | null
  progressPct?: number | null
}

/** PATCH `/arquitectura-projects/:id` (el código solo cambia al pulsar «Regenerar») */
export interface UpdateArquitecturaProjectPayload {
  code?: string
  name?: string
  clientId?: string
  projectType?: ArquitecturaProjectType
  status?: ArquitecturaProjectStatus
  addressLine?: string | null
  city?: string | null
  interventionLevel?: string | null
  executionTimeNote?: string | null
  currency?: string
  defaultUtilityPct?: number | null
  defaultIgvPct?: number | null
  defaultOverheadPct?: number | null
  exchangeRate?: number | null
  districtId?: string | null
  areaSqm?: number | null
  levelsCount?: number | null
  environmentsNote?: string | null
  startDate?: string | null
  estimatedEndDate?: string | null
  designerAgentId?: string | null
  architectJrAgentId?: string | null
  architectSrAgentId?: string | null
  supervisorAgentId?: string | null
  commercialAgentId?: string | null
  estimatedBudget?: number | null
  projectedCost?: number | null
  expectedMargin?: number | null
  progressPct?: number | null
}

/** Lo que emite el formulario de proyecto (alta y edición) */
export type ArquitecturaProjectFormPayload = Omit<CreateArquitecturaProjectPayload, 'applicationSlug'>

/** Proyectos de un cliente (listado de clientes) */
export interface ArquitecturaClientProjectsSummary {
  clientId: string
  total: number
  active: number
}

/** Cobro de un cliente en cualquiera de sus proyectos (ficha del cliente) */
export interface ArquitecturaClientPaymentDto {
  id: string
  paidAt: string
  amount: number
  /** Moneda efectiva: la del cobro o la del proyecto */
  currency: string
  concept: string
  paymentType: string
  status: string
  project: { id: string; code: string; name: string }
}
