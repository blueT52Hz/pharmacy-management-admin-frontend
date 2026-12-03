import { z } from 'zod'
import { idSchema } from './common'
import { stockMovementTypeSchema, stockRowSchema, type StockMovementType } from './stock'

/**
 * Phần tồn kho/lô mà BE (`/stock/*`) có thêm so với contract mock (đợt 5): trạng thái lô, tồn giữ/khả dụng,
 * giá nhập, NCC, thông tin khoá lô, sổ kho theo cursor. Mock không có các trường này → đều tuỳ chọn trên `StockRow`.
 */

export const batchStatusSchema = z.enum(['AVAILABLE', 'QUARANTINE', 'RECALLED'])
export type BatchStatus = z.infer<typeof batchStatusSchema>

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  AVAILABLE: 'Khả dụng',
  QUARANTINE: 'Cách ly',
  RECALLED: 'Thu hồi',
}

/** Trường lô chỉ BE có. `batchId` = id lô BE (theo chi nhánh) — chỉ dùng trong màn BE, không tra store mock. */
export const stockBatchExtraSchema = z.object({
  batchId: idSchema,
  status: batchStatusSchema,
  reservedQty: z.number(),
  availableQty: z.number(),
  isSellable: z.boolean(),
  /** `null`: người xem không có quyền xem giá nhập (K8). */
  importPrice: z.number().nullable(),
  supplierName: z.string().nullable(),
  blockedReason: z.string().nullable(),
  blockedAt: z.string().nullable(),
  blockedByName: z.string().nullable(),
})
export type StockBatchExtra = z.infer<typeof stockBatchExtraSchema>

/** Dòng bảng tồn theo lô: `StockRow` + phần BE (mock không có `be`). */
export const stockBatchRowSchema = stockRowSchema.extend({ be: stockBatchExtraSchema.optional() })
export type StockBatchRow = z.infer<typeof stockBatchRowSchema>

/** Dòng tab "Theo hàng": tồn gộp theo (chi nhánh, hàng). */
export const productStockRowSchema = z.object({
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
  isLow: z.boolean(),
})
export type ProductStockRow = z.infer<typeof productStockRowSchema>

/** Dòng sổ kho BE (cursor). `balanceAfter` BE tính theo LÔ (không phải theo hàng). */
export const stockLedgerRowSchema = z.object({
  id: idSchema,
  occurredAt: z.string(),
  type: stockMovementTypeSchema,
  /**
   * Loại HIỂN THỊ của BE (STOCK_TAKE / INTERNAL_USE thay cho ADJUST…). BE cũ chưa có → suy từ `type`
   * (điều chỉnh coi là Kiểm kho).
   */
  ledgerType: z.string(),
  refType: z.string(),
  refLabel: z.string(),
  refId: z.string(),
  /** Mã chứng từ đọc được (BE `refCode`); null khi chứng từ không còn. */
  refCode: z.string().nullable(),
  branchId: idSchema,
  drugId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  batchId: idSchema,
  lotNumber: z.string(),
  qtyDelta: z.number(),
  balanceAfter: z.number(),
  /** Tồn thuốc (mọi lô) của chi nhánh sau bút toán — BE tính (B5). null = BE cũ không trả. */
  productBalanceAfter: z.number().nullable(),
  unitCost: z.number().nullable(),
  createdByName: z.string(),
  note: z.string(),
})
export type StockLedgerRow = z.infer<typeof stockLedgerRowSchema>

/** Nhãn loại chứng từ gốc của dòng sổ kho (BE chỉ trả `refType` + `refId`). */
export const STOCK_REF_TYPE_LABELS: Record<string, string> = {
  GOODS_RECEIPT: 'Phiếu nhập',
  ORDER: 'Hoá đơn',
  STOCK_TRANSFER: 'Phiếu chuyển',
  STOCK_ADJUSTMENT: 'Phiếu điều chỉnh',
  OPENING_STOCK: 'Tồn đầu',
}

/** Loại biến động BE → FE. FE `opening`, `internal_use` không có ở BE. */
export const BE_MOVEMENT_TYPE_TO_FE: Record<string, StockMovementType> = {
  IMPORT: 'receipt',
  SALE: 'sale',
  TRANSFER_OUT: 'transfer_out',
  TRANSFER_IN: 'transfer_in',
  ADJUST: 'adjustment',
  DISPOSE: 'disposal',
  RETURN_IN: 'return',
  RETURN_OUT: 'purchase_return',
}

/** Loại biến động gửi BE (lọc sổ kho) — thứ tự hiển thị trong select. */
export const BE_MOVEMENT_TYPES = Object.keys(BE_MOVEMENT_TYPE_TO_FE)

/**
 * Một lô vừa đổi trạng thái ở BE, đưa vào store mock (`applyBeBatchStatusToStore`).
 * `availableQuantity/expiryDate/manufacturingDate` chỉ cần khi mở khoá (đích = tồn khả dụng BE).
 */
export type BeBatchStatusChange = {
  batchId: string
  branchId: string
  productId: string
  batchNumber: string
  status: BatchStatus
  availableQuantity?: number
  expiryDate?: string
  manufacturingDate?: string | null
}
