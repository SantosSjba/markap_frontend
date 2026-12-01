import type {
  ContabilidadLibroMayorAccountDTO,
  ContabilidadPleBookDTO,
  ContabilidadPleExportLogDTO,
  ContabilidadPleGenerateResultDTO,
  ContabilidadPleGeneratedFileDTO,
  ContabilidadPleMandatoryProfileDTO,
  ContabilidadSireBook,
  ContabilidadSireComparisonDTO,
  ContabilidadSireOpportunity,
  PleRegisterListResponse,
  PleRegisterResponse,
  PleTreasuryMovementRow,
} from '../ple.types'

export interface ContabilidadPleRepository {
  listBooks(): Promise<{ books: ContabilidadPleBookDTO[] }>
  getMandatoryProfile(): Promise<ContabilidadPleMandatoryProfileDTO>
  listExportLogs(periodId?: string, limit?: number): Promise<ContabilidadPleExportLogDTO[]>
  generateBooks(periodId: string, bookCodes: string[]): Promise<ContabilidadPleGenerateResultDTO>
  downloadZip(periodId: string, bookCodes: string[]): Promise<{ blob: Blob; fileName: string }>
  generateBook(periodId: string, bookCode: string): Promise<ContabilidadPleGeneratedFileDTO>
  getLibroMayor(
    periodId: string,
    accountId?: string,
  ): Promise<{ accounts: ContabilidadLibroMayorAccountDTO[] }>

  /** SIRE: genera el TXT de reemplazo (02) o ajuste posterior (03) del RVIE / RCE. */
  generateSire(
    periodId: string,
    book: ContabilidadSireBook,
    body: { opportunity: ContabilidadSireOpportunity; correlative?: number },
  ): Promise<ContabilidadPleGeneratedFileDTO>
  /** SIRE: descarga el TXT con su nombre oficial de 35 caracteres. */
  downloadSire(
    periodId: string,
    book: ContabilidadSireBook,
    body: { opportunity: ContabilidadSireOpportunity; correlative?: number },
  ): Promise<{ blob: Blob; fileName: string }>
  /** SIRE: compara la propuesta descargada de SUNAT (TXT o ZIP) con los registros del periodo. */
  compareSire(periodId: string, book: ContabilidadSireBook, file: File): Promise<ContabilidadSireComparisonDTO>

  /** Registro de ventas con notas de crédito (negativas) y débito, igual que el PLE 14.1 / RVIE. */
  listSalesRegister(periodId: string): Promise<PleRegisterResponse>
  /** Registro de compras con notas de crédito (negativas) y débito, igual que el PLE 8.1 / RCE. */
  listPurchaseRegister(periodId: string): Promise<PleRegisterResponse>
  listTreasuryMovements(
    periodId: string,
    sourceType: 'CASH' | 'BANK',
  ): Promise<PleRegisterListResponse<PleTreasuryMovementRow>>
}
