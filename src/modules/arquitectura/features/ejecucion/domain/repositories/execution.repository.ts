import type {
  CreateExecutionActualCostPayload,
  CreateExecutionEvidencePayload,
  CreateExecutionIncidentPayload,
  CreateExecutionMilestonePayload,
  CreateExecutionTaskPayload,
  ArquitecturaExecutionEvidenceDto,
  ArquitecturaExecutionIncidentDto,
  ArquitecturaExecutionMilestoneDto,
  ArquitecturaExecutionOverviewDto,
  ArquitecturaExecutionTaskDto,
  UpdateExecutionIncidentPayload,
  UpdateExecutionMilestonePayload,
  UpdateExecutionTaskPayload,
  UploadExecutionEvidencePayload,
} from '../execution.types'
export interface ArquitecturaExecutionRepository {
  getOverview(projectId: string): Promise<ArquitecturaExecutionOverviewDto>
  patchProgress(projectId: string, progressPct: number): Promise<unknown>
  createTask(
    projectId: string,
    payload: CreateExecutionTaskPayload,
  ): Promise<ArquitecturaExecutionTaskDto>
  updateTask(
    projectId: string,
    taskId: string,
    payload: UpdateExecutionTaskPayload,
  ): Promise<ArquitecturaExecutionTaskDto>
  deleteTask(projectId: string, taskId: string): Promise<void>
  createEvidence(
    projectId: string,
    payload: CreateExecutionEvidencePayload,
  ): Promise<ArquitecturaExecutionEvidenceDto>
  uploadEvidence(
    projectId: string,
    payload: UploadExecutionEvidencePayload,
  ): Promise<ArquitecturaExecutionEvidenceDto>
  deleteEvidence(projectId: string, evidenceId: string): Promise<void>
  createIncident(
    projectId: string,
    payload: CreateExecutionIncidentPayload,
  ): Promise<ArquitecturaExecutionIncidentDto>
  updateIncident(
    projectId: string,
    incidentId: string,
    payload: UpdateExecutionIncidentPayload,
  ): Promise<ArquitecturaExecutionIncidentDto>
  createActualCost(projectId: string, payload: CreateExecutionActualCostPayload): Promise<unknown>
  createMilestone(
    projectId: string,
    payload: CreateExecutionMilestonePayload,
  ): Promise<ArquitecturaExecutionMilestoneDto>
  updateMilestone(
    projectId: string,
    milestoneId: string,
    payload: UpdateExecutionMilestonePayload,
  ): Promise<ArquitecturaExecutionMilestoneDto>
  deleteMilestone(projectId: string, milestoneId: string): Promise<void>
  deleteActualCost(projectId: string, costId: string): Promise<void>
  getDownloadUrl(archivoId: string): Promise<string>
}
