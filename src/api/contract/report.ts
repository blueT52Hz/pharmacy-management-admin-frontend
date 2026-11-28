import { z } from 'zod'
import { idSchema } from './common'
import { batchStatusSchema } from './stock-batch'

export const reportRangeSchema = z.object({
  from: z.string().min(1, 'Thiếu ngày bắt đầu'),
  to: z.string().min(1, 'Thiếu ngày kết thúc'),
  /** Rỗng = gộp mọi chi nhánh user được xem. */
  branchIds: z.array(idSchema).optional(),
})
export type ReportRange = z.infer<typeof reportRangeSchema>

/**
 * Lãi gộp (BE 10/11/2026) — tuỳ chọn: mock và BE cũ không trả. `grossProfit` có thể âm (bán dưới giá vốn);
 * `grossMarginPct` = lãi / doanh thu × 100 (1 chữ số), `null` khi doanh thu ≤ 0.
 */
const profitFields = {
  cogs: z.number().optional(),
  grossProfit: z.number().optional(),
  grossMarginPct: z.number().nullish(),
}

export const salesReportSchema = z.object({
  totalRevenue: z.number(),
  orderCount: z.number().int(),
  avgOrderValue: z.number(),
  totalCogs: z.number().optional(),
  grossProfit: z.number().optional(),
  grossMarginPct: z.number().nullish(),
  /** Doanh thu theo ngày, để vẽ biểu đồ. */
  daily: z.array(
    z.object({
      date: z.string(),
      revenue: z.number(),
      orders: z.number().int(),
      cogs: z.number().optional(),
      grossProfit: z.number().optional(),
    })
  ),
  byBranch: z.array(
    z.object({
      branchId: idSchema,
      branchName: z.string(),
      revenue: z.number(),
      orderCount: z.number().int(),
      ...profitFields,
    })
  ),
  topDrugs: z.array(
    z.object({
      drugId: idSchema,
      drugName: z.string(),
      qtyInBase: z.number().int(),
      revenue: z.number(),
      ...profitFields,
    })
  ),
})
/** Xếp top sản phẩm (BE `topBy`): doanh thu (mặc định) hoặc lãi gộp. */
export type SalesTopBy = 'revenue' | 'grossProfit'
export type SalesReport = z.infer<typeof salesReportSchema>

/** Hình thức tiền BE (`payments.method`, phiếu chi NCC). Chuỗi lạ vẫn nhận để BE thêm hình thức không làm vỡ màn. */
export const cashMethodSchema = z.string()

/**
 * Báo cáo cuối ngày (BE Đợt 4, `GET /reports/end-of-day`): DÒNG TIỀN theo ngày tiền vào/ra giờ VN — hoàn tính vào
 * NGÀY HOÀN (khác Doanh thu: trừ về ngày thu gốc). `byStaff` bỏ đơn không có nhân viên; `netAmount` có thể âm.
 */
export const endOfDayReportSchema = z.object({
  date: z.string(),
  sales: z.object({
    orderCount: z.number().int(),
    grossAmount: z.number(),
    refundAmount: z.number(),
    netAmount: z.number(),
    cancelledCount: z.number().int(),
  }),
  byMethod: z.array(z.object({ method: cashMethodSchema, received: z.number(), refunded: z.number(), net: z.number() })),
  supplier: z.object({
    receiptCount: z.number().int(),
    receiptAmount: z.number(),
    paymentCount: z.number().int(),
    paymentAmount: z.number(),
    paymentByMethod: z.array(z.object({ method: cashMethodSchema, amount: z.number() })),
  }),
  topProducts: z.array(
    z.object({ productId: idSchema, productName: z.string(), qtyBase: z.number(), amount: z.number() })
  ),
  byStaff: z.array(
    z.object({ staffId: idSchema, staffName: z.string(), orderCount: z.number().int(), netAmount: z.number() })
  ),
  /** Mỗi chi nhánh trong phạm vi một dòng (kể cả 0đ); tổng các dòng = `sales` / `supplier`. BE cũ không trả → rỗng. */
  byBranch: z
    .array(
      z.object({
        branchId: idSchema,
        branchName: z.string(),
        orderCount: z.number().int(),
        cancelledCount: z.number().int(),
        grossAmount: z.number(),
        refundAmount: z.number(),
        netAmount: z.number(),
        receiptCount: z.number().int(),
        receiptAmount: z.number(),
        paymentCount: z.number().int(),
        paymentAmount: z.number(),
      })
    )
    .default([]),
})
export type EndOfDayReport = z.infer<typeof endOfDayReportSchema>
export type EndOfDayBranchRow = EndOfDayReport['byBranch'][number]

/**
 * Báo cáo nhân viên (BE Đợt 4, `GET /reports/staff`, ≤ 92 ngày): gộp theo người lập đơn. Doanh thu = tiền thực giữ lại,
 * hoàn trừ về NGÀY THU GỐC (như Doanh thu). `branchName` null khi nhân viên làm nhiều chi nhánh / toàn chuỗi.
 * `totals` không có giá vốn / lãi gộp — FE cộng từ `byStaff`.
 */
export const staffReportSchema = z.object({
  totals: z.object({
    orderCount: z.number().int(),
    revenue: z.number(),
    cancelledCount: z.number().int(),
    refundAmount: z.number(),
  }),
  byStaff: z.array(
    z.object({
      staffId: idSchema,
      staffName: z.string(),
      branchName: z.string().nullish(),
      orderCount: z.number().int(),
      revenue: z.number(),
      avgOrderValue: z.number(),
      cancelledCount: z.number().int(),
      refundAmount: z.number(),
      cogs: z.number(),
      grossProfit: z.number(),
    })
  ),
})
export type StaffReport = z.infer<typeof staffReportSchema>
export type StaffReportRow = StaffReport['byStaff'][number]

/** Trường công nợ: `null` khi người xem thiếu quyền `supplier-debt:read` (FE hiện "—"). */
const debtField = z.number().nullable()

/**
 * Báo cáo nhà cung cấp (BE Đợt 4, `GET /reports/supplier`, ≤ 366 ngày): nhập hàng, trả hàng NCC, đã trả, điều chỉnh,
 * nợ đầu / cuối kỳ theo NCC + top 10 sản phẩm nhập. Thiếu `supplier-debt:read`: paid/adjustment/opening/closing = null
 * (cả `totals`) và NCC chỉ có nợ cũ bị ẩn.
 */
export const supplierReportSchema = z.object({
  totals: z.object({
    purchaseAmount: z.number(),
    returnAmount: z.number(),
    paidAmount: debtField,
    adjustmentAmount: debtField,
    openingDebt: debtField,
    closingDebt: debtField,
  }),
  bySupplier: z.array(
    z.object({
      supplierId: idSchema,
      supplierCode: z.string(),
      supplierName: z.string(),
      receiptCount: z.number().int(),
      purchaseAmount: z.number(),
      returnCount: z.number().int(),
      returnAmount: z.number(),
      paidAmount: debtField,
      adjustmentAmount: debtField,
      openingDebt: debtField,
      closingDebt: debtField,
    })
  ),
  /**
   * Mỗi chi nhánh trong phạm vi một dòng (kể cả 0đ), cùng cột như `totals`; phiếu chi tính vào chi nhánh của phiếu nhập
   * được phân bổ; tổng các dòng = `totals`. BE cũ không trả → rỗng.
   */
  byBranch: z
    .array(
      z.object({
        branchId: idSchema,
        branchName: z.string(),
        receiptCount: z.number().int(),
        purchaseAmount: z.number(),
        returnCount: z.number().int(),
        returnAmount: z.number(),
        paidAmount: debtField,
        adjustmentAmount: debtField,
        openingDebt: debtField,
        closingDebt: debtField,
      })
    )
    .default([]),
  topProducts: z.array(
    z.object({ productId: idSchema, productName: z.string(), qtyBase: z.number(), amount: z.number() })
  ),
})
export type SupplierReport = z.infer<typeof supplierReportSchema>
export type SupplierReportRow = SupplierReport['bySupplier'][number]
export type SupplierReportBranchRow = SupplierReport['byBranch'][number]

/**
 * Phiếu nhập tạo nên báo cáo NCC (BE `GET /reports/supplier/receipts`): cùng điều kiện cột "Phiếu nhập" nên `total` = số
 * phiếu ở bảng. `paidAmount`/`remaining` null khi thiếu `supplier-debt:read`. `returnAmount` = trả hàng gắn với phiếu.
 */
export const supplierReceiptsSchema = z.object({
  items: z.array(
    z.object({
      id: idSchema,
      code: z.string(),
      confirmedAt: z.string(),
      supplierId: idSchema,
      supplierName: z.string(),
      branchId: idSchema,
      branchName: z.string(),
      totalAmount: z.number(),
      paidAmount: debtField,
      returnAmount: z.number(),
      remaining: debtField,
    })
  ),
  total: z.number().int(),
})
export type SupplierReportReceipts = z.infer<typeof supplierReceiptsSchema>
export type SupplierReportReceiptItem = SupplierReportReceipts['items'][number]

export const inventoryReportSchema = z.object({
  lotCount: z.number().int(),
  drugCount: z.number().int(),
  /** Ước tính — xem ghi chú trên UI. */
  estimatedValue: z.number(),
  inTransitQty: z.number().int(),
  byBranch: z.array(
    z.object({
      branchId: idSchema,
      branchName: z.string(),
      lotCount: z.number().int(),
      estimatedValue: z.number(),
    })
  ),
  expirySummary: z.object({
    expired: z.number().int(),
    critical: z.number().int(),
    warning: z.number().int(),
    info: z.number().int(),
    ok: z.number().int(),
  }),
})
export type InventoryReport = z.infer<typeof inventoryReportSchema>

export const expiringLotRowSchema = z.object({
  branchId: idSchema,
  branchName: z.string(),
  drugId: idSchema,
  drugName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
  daysLeft: z.number().int(),
  qtyOnHand: z.number().int(),
  /** `null`: người xem không có quyền xem giá nhập (K8). */
  estimatedValue: z.number().nullable(),
  /** Chỉ có khi đọc BE (đợt 8): id lô + trạng thái lô. */
  batchId: idSchema.optional(),
  status: batchStatusSchema.optional(),
})
export type ExpiringLotRow = z.infer<typeof expiringLotRowSchema>

/** Dòng "Sắp hết hàng" (BE `/stock/reports/low-stock`, một chi nhánh). `shortage` = ngưỡng − bán được. */
export const lowStockRowSchema = z.object({
  branchId: idSchema,
  branchCode: z.string(),
  drugId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  onHand: z.number(),
  reserved: z.number(),
  sellable: z.number(),
  nearestExpiry: z.string().nullable(),
  minStockLevel: z.number(),
  shortage: z.number(),
})
export type LowStockRow = z.infer<typeof lowStockRowSchema>

/** Dòng xuất nhập tồn theo hàng (đơn vị gốc). `inQty/outQty` = tổng nhập/xuất; các `*Qty` còn lại theo loại phát sinh. */
export const movementSummaryRowSchema = z.object({
  drugId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  /** Đơn vị gốc (đơn vị đếm SL). */
  baseUnitName: z.string(),
  opening: z.number(),
  inQty: z.number(),
  outQty: z.number(),
  closing: z.number(),
  /** Giá trị tiền (đồng) theo giá vốn trên từng bút toán. */
  openingValue: z.number(),
  inValue: z.number(),
  outValue: z.number(),
  closingValue: z.number(),
  importQty: z.number(),
  saleQty: z.number(),
  transferInQty: z.number(),
  transferOutQty: z.number(),
  adjustQty: z.number(),
  disposeQty: z.number(),
  returnInQty: z.number(),
  returnOutQty: z.number(),
})
export type MovementSummaryRow = z.infer<typeof movementSummaryRowSchema>

/** Xuất nhập tồn gộp theo chi nhánh (đơn vị gốc cộng mọi thuốc; giá trị theo giá vốn bút toán). */
export const movementSummaryBranchRowSchema = z.object({
  branchId: idSchema,
  branchCode: z.string(),
  branchName: z.string(),
  opening: z.number(),
  inQty: z.number(),
  outQty: z.number(),
  closing: z.number(),
  openingValue: z.number(),
  inValue: z.number(),
  outValue: z.number(),
  closingValue: z.number(),
})
export type MovementSummaryBranchRow = z.infer<typeof movementSummaryBranchRowSchema>

/** `branchId` null = toàn chuỗi. `byBranch`: tổng từng chi nhánh trong phạm vi (BE cũ không có → rỗng). */
export const movementSummarySchema = z.object({
  branchId: z.string().nullable(),
  fromDate: z.string(),
  toDate: z.string(),
  rows: z.array(movementSummaryRowSchema),
  byBranch: z.array(movementSummaryBranchRowSchema),
})
export type MovementSummary = z.infer<typeof movementSummarySchema>

/** BE từ chối kỳ dài hơn mức này (400) — client chặn trước khi gọi. */
export const MOVEMENT_SUMMARY_MAX_DAYS = 366
