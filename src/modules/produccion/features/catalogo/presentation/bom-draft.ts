import type {
  ProduccionFurnitureBomLineDto,
  ProduccionFurnitureBomLineInput,
} from '../domain/catalog.types'

/** Línea del editor BOM. `free`: sin vínculo a almacén (nombre y unidad manuales). */
export interface BomLineDraft {
  key: string
  free: boolean
  materialId: string
  materialName: string
  unit: string
  quantity: number | ''
  wastePercent: number | ''
  unitCost: number | ''
  notes: string
}

export function newBomKey(): string {
  return `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function bomDraftsFromDetail(lines: ProduccionFurnitureBomLineDto[]): BomLineDraft[] {
  return [...lines]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((l) => ({
      key: l.id,
      free: !l.materialId,
      materialId: l.materialId ?? '',
      materialName: l.materialName,
      unit: l.unit,
      quantity: l.quantity,
      wastePercent: l.wastePercent ?? '',
      unitCost: l.unitCost ?? '',
      notes: l.notes ?? '',
    }))
}

/** Una línea está completa si tiene material (vinculado o nombre+unidad) y cantidad positiva. */
export function isBomDraftComplete(l: BomLineDraft): boolean {
  const q = Number(l.quantity)
  if (l.quantity === '' || !Number.isFinite(q) || q <= 0) return false
  return l.free ? !!l.materialName.trim() && !!l.unit.trim() : !!l.materialId
}

export function bomDraftsToPayload(lines: BomLineDraft[]): ProduccionFurnitureBomLineInput[] {
  return lines.filter(isBomDraftComplete).map((l) => {
    const base = {
      quantity: Number(l.quantity),
      wastePercent: l.wastePercent === '' ? null : Number(l.wastePercent),
      notes: l.notes.trim() || null,
    }
    if (!l.free) return { ...base, materialId: l.materialId }
    return {
      ...base,
      materialId: null,
      materialName: l.materialName.trim(),
      unit: l.unit.trim(),
      unitCost: l.unitCost === '' ? null : Number(l.unitCost),
    }
  })
}
