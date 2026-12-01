import type { CurrencyCode } from '@shared/utils/money'

/**
 * Reportes y dashboard de Producción (`/produccion-reports/*`, `/produccion-dashboard`).
 * Los montos por moneda vienen en listas ordenadas PEN, USD, EUR y nunca se suman entre sí.
 */
export interface CurrencyAmount {
  currency: CurrencyCode
  amount: number
}

/** Días de Lima (YYYY-MM-DD), ambos inclusivos. */
export interface ProduccionReportRange {
  from: string
  to: string
}

export type ProduccionReportKind = 'sales' | 'production' | 'profitability' | 'collections' | 'inventory' | 'purchases'

// ── Ventas ───────────────────────────────────────────────────────────────
export interface ProduccionSalesReport {
  period: ProduccionReportRange
  baseCurrency: CurrencyCode
  /** Montos netos: subtotal tras descuentos, sin IGV. */
  quoted: { count: number; byCurrency: CurrencyAmount[] }
  accepted: { count: number; byCurrency: CurrencyAmount[] }
  rejected: { count: number }
  acceptanceRate: number | null
  monthly: {
    month: string
    quotedCount: number
    acceptedCount: number
    quotedByCurrency: CurrencyAmount[]
    acceptedByCurrency: CurrencyAmount[]
  }[]
  byClient: {
    clientId: string
    clientName: string
    quotedCount: number
    acceptedCount: number
    quotedByCurrency: CurrencyAmount[]
    acceptedByCurrency: CurrencyAmount[]
  }[]
  byCategory: { category: string; quantity: number; linesCount: number; acceptedByCurrency: CurrencyAmount[] }[]
}

// ── Producción ───────────────────────────────────────────────────────────
export interface ProduccionOverdueWorkOrder {
  id: string
  code: string
  status: string
  clientName: string | null
  orderCode: string | null
  dueDay: string | null
  daysLate: number
  currentStageKey: string | null
  stageLabel: string | null
  progressPercent: number
}

export interface ProduccionProductionReport {
  period: ProduccionReportRange
  completedCount: number
  completedByMonth: { month: string; count: number }[]
  avgDaysByStage: { stageKey: string; label: string; avgDays: number; count: number }[]
  avgLeadDays: number | null
  onTime: { withDueDate: number; onTime: number; percent: number | null }
  overdue: { count: number; items: ProduccionOverdueWorkOrder[] }
}

// ── Rentabilidad (moneda base) ───────────────────────────────────────────
export interface ProduccionProfitabilityOrder {
  orderId: string
  code: string
  clientName: string
  status: string
  completedDay: string | null
  currency: CurrencyCode
  exchangeRate: number | null
  /** En la moneda del pedido, sin IGV. */
  subtotal: number
  revenueBase: number | null
  estimatedCost: number | null
  estimatedProfit: number | null
  estimatedMarginPercent: number | null
  workOrdersCost: number | null
  fromStockCost: number | null
  deliveryCostBase: number | null
  realCost: number | null
  realProfit: number | null
  marginPercent: number | null
  estimateBackfilled: boolean
  estimateMissing: boolean
  costMissing: boolean
  missingRate: boolean
}

export interface ProduccionProfitabilityFurniture {
  furnitureId: string | null
  code: string | null
  name: string
  category: string | null
  isCustom: boolean
  quantity: number
  ordersCount: number
  revenueBase: number
  estimatedCost: number
  realCost: number
  realProfit: number
  marginPercent: number | null
}

export interface ProduccionProfitabilityReport {
  period: ProduccionReportRange
  baseCurrency: CurrencyCode
  orders: ProduccionProfitabilityOrder[]
  byFurniture: ProduccionProfitabilityFurniture[]
  totals: {
    ordersCount: number
    excludedMissingRate: number
    ordersWithMissingCost: number
    revenueBase: number
    estimatedCost: number
    estimatedProfit: number
    estimatedMarginPercent: number | null
    realCost: number
    realProfit: number
    marginPercent: number | null
  }
}

// ── Cobranzas ────────────────────────────────────────────────────────────
export interface ProduccionCollectionsReport {
  period: ProduccionReportRange
  collected: {
    paymentsCount: number
    /** Neto: pagos − devoluciones. */
    byCurrency: CurrencyAmount[]
    receivedByCurrency: CurrencyAmount[]
    refundedByCurrency: CurrencyAmount[]
  }
  /** Foto a hoy: pedidos no cancelados con saldo. */
  pending: { ordersCount: number; byCurrency: CurrencyAmount[] }
  aging: { key: '0-30' | '31-60' | '61-90' | '90+'; label: string; count: number; byCurrency: CurrencyAmount[] }[]
  topDebtors: {
    clientId: string
    clientName: string
    ordersCount: number
    pendingByCurrency: CurrencyAmount[]
    oldestDays: number
  }[]
}

// ── Almacén ──────────────────────────────────────────────────────────────
export interface ProduccionInventoryReport {
  period: ProduccionReportRange
  baseCurrency: CurrencyCode
  valuation: {
    totalValue: number
    materialsCount: number
    materialsWithStock: number
    byCategory: { category: string; itemCount: number; value: number }[]
  }
  belowMin: {
    count: number
    items: {
      id: string
      code: string
      name: string
      category: string
      unit: string
      currentStock: number
      minStockQty: number
      shortageQty: number
      avgUnitCost: number
    }[]
  }
  consumption: {
    totalCost: number
    materialsCount: number
    items: {
      materialId: string
      code: string
      name: string
      unit: string
      quantity: number
      cost: number
      avgStockQty: number
      rotation: number | null
    }[]
  }
}

// ── Compras ──────────────────────────────────────────────────────────────
export interface ProduccionPurchasesReport {
  period: ProduccionReportRange
  baseCurrency: CurrencyCode
  received: { receiptsCount: number; purchaseOrdersCount: number; byCurrency: CurrencyAmount[]; base: number }
  bySupplier: {
    supplierId: string
    supplierName: string
    purchaseOrdersCount: number
    receivedByCurrency: CurrencyAmount[]
    receivedBase: number
  }[]
  pending: {
    purchaseOrdersCount: number
    byCurrency: CurrencyAmount[]
    items: {
      id: string
      code: string
      status: string
      supplierId: string
      supplierName: string
      currency: CurrencyCode
      expectedDay: string | null
      pendingAmount: number
    }[]
  }
}

export interface ProduccionReportByKind {
  sales: ProduccionSalesReport
  production: ProduccionProductionReport
  profitability: ProduccionProfitabilityReport
  collections: ProduccionCollectionsReport
  inventory: ProduccionInventoryReport
  purchases: ProduccionPurchasesReport
}

// ── Dashboard ────────────────────────────────────────────────────────────
export type ProduccionActivityType = 'WORK_ORDER' | 'DELIVERY' | 'PAYMENT' | 'STOCK_MOVEMENT'

export interface ProduccionDashboard {
  today: string
  week: ProduccionReportRange
  baseCurrency: CurrencyCode
  kpis: {
    activeWorkOrders: number
    overdueWorkOrders: number
    deliveriesThisWeek: number
    receivableByCurrency: CurrencyAmount[]
    openQuotations: number
    materialsBelowMin: number
  }
  /** Últimos 12 meses, neto (sin IGV). */
  monthlyAcceptedSales: { month: string; count: number; byCurrency: CurrencyAmount[] }[]
  /** `stageKey: null` = «Sin iniciar». */
  workOrdersByStage: { stageKey: string | null; label: string; count: number }[]
  alerts: {
    overdueDeliveries: {
      count: number
      items: {
        id: string
        code: string
        orderId: string
        orderCode: string
        clientName: string
        scheduledAt: string
        scheduledDay: string
        daysLate: number
      }[]
    }
    readyWithBalance: {
      count: number
      items: { id: string; code: string; clientName: string; currency: CurrencyCode; total: number; pending: number }[]
    }
    workOrderShortages: {
      count: number
      items: {
        workOrderId: string
        workOrderCode: string
        materials: {
          materialId: string
          code: string
          name: string
          unit: string
          pendingQty: number
          availableQty: number
          shortageQty: number
        }[]
      }[]
    }
    expiringQuotations: {
      count: number
      items: {
        id: string
        code: string
        clientName: string
        status: string
        validUntil: string
        currency: CurrencyCode
        total: number
        daysLeft: number
      }[]
    }
  }
  recentActivity: {
    type: ProduccionActivityType
    entityId: string
    /** Pedido (pagos, entregas) o material (movimientos). */
    relatedId: string | null
    title: string
    detail: string
    occurredAt: string
  }[]
}
