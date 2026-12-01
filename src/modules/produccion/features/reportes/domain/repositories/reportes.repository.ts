import type {
  ProduccionDashboard,
  ProduccionReportByKind,
  ProduccionReportKind,
  ProduccionReportRange,
} from '../reportes.types'
export interface ProduccionReportesRepository {
  getReport: <K extends ProduccionReportKind>(kind: K, range: ProduccionReportRange) => Promise<ProduccionReportByKind[K]>
  getDashboard: () => Promise<ProduccionDashboard>
}
