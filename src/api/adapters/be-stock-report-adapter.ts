import { z } from 'zod'
import type { ExpiringLotRow, LowStockRow, MovementSummary } from '@/api/contract'
import { beStockBatchViewSchema } from './be-stock-adapter'

/**
 * Báo cáo kho BE (`/stock/reports/*`) → view model FE (đợt 8). Số parse `z.coerce.number()`;
 * trường nullable BE dùng `nullish()`.
 */
const num = z.coerce.number()

/** Lô near-expiry = lô view đợt 5 + `daysToExpiry` (BE tính sẵn; schema đợt 5 bỏ qua trường này). */
export const beNearExpiryBatchSchema = beStockBatchViewSchema.extend({ daysToExpiry: num.nullish() })
export type BeNearExpiryBatch = z.infer<typeof beNearExpiryBatchSchema>

const MS_PER_DAY = 86_400_000

/** Dự phòng khi BE không trả `daysToExpiry`: chênh ngày lịch (UTC) từ hôm nay tới HSD. */
function daysUntil(expiry: string): number {
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const d = new Date(expiry)
  return Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - today) / MS_PER_DAY)
}

/** Giá trị = giá nhập × tồn thực của lô (BE không trả giá trị; FE tự nhân). */
export function toFeExpiringLotRow(b: BeNearExpiryBatch): ExpiringLotRow {
  return {
    batchId: b.id,
    branchId: b.branch.id,
    branchName: b.branch.name,
    drugId: b.product.id,
    drugName: b.product.name,
    lotNumber: b.batchNumber,
    expDate: b.expiryDate,
    daysLeft: b.daysToExpiry ?? daysUntil(b.expiryDate),
    qtyOnHand: b.quantityOnHand,
    estimatedValue: b.importPrice === null ? null : b.importPrice * b.quantityOnHand,
    status: b.status,
  }
}

/** Dòng low-stock BE (`/stock/reports/low-stock`). */
export const beLowStockRowSchema = z.object({
  branchId: z.string(),
  branchCode: z.string(),
  productId: z.string(),
  productCode: z.string(),
  productName: z.string(),
  onHand: num,
  reserved: num,
  sellable: num,
  nearestExpiry: z.string().nullish(),
  minStockLevel: num.nullish(),
  shortage: num,
})
export type BeLowStockRow = z.infer<typeof beLowStockRowSchema>

/** BE trả mảng trần (T0); nếu sau này đổi sang trang `{hits}` vẫn đọc được. */
export const beLowStockResultSchema = z.union([
  z.array(beLowStockRowSchema),
  z.object({ hits: z.array(beLowStockRowSchema) }).transform((p) => p.hits),
])

export function toFeLowStockRow(r: BeLowStockRow): LowStockRow {
  return {
    branchId: r.branchId,
    branchCode: r.branchCode,
    drugId: r.productId,
    drugCode: r.productCode,
    drugName: r.productName,
    onHand: r.onHand,
    reserved: r.reserved,
    sellable: r.sellable,
    nearestExpiry: r.nearestExpiry ?? null,
    minStockLevel: r.minStockLevel ?? 0,
    shortage: r.shortage,
  }
}

/** Dòng movement-summary BE: `inQuantity/outQuantity` (tổng nhập/xuất) → FE `inQty/outQty`. */
export const beMovementSummaryRowSchema = z.object({
  productId: z.string(),
  productCode: z.string(),
  productName: z.string(),
  baseUnitName: z.string().default(''),
  opening: num,
  inQuantity: num,
  outQuantity: num,
  closing: num,
  // null (không có quyền xem giá nhập, K8) → 0; màn ẩn công tắc "Giá trị" với người này.
  openingValue: num.default(0),
  inValue: num.default(0),
  outValue: num.default(0),
  closingValue: num.default(0),
  importQty: num,
  saleQty: num,
  transferInQty: num,
  transferOutQty: num,
  adjustQty: num,
  disposeQty: num,
  returnInQty: num,
  returnOutQty: num,
})

/** Dòng `byBranch` BE: tổng theo chi nhánh, giá trị null khi không xem được giá vốn → 0. */
export const beMovementSummaryBranchRowSchema = z.object({
  branchId: z.string(),
  branchCode: z.string().default(''),
  branchName: z.string(),
  opening: num,
  inQuantity: num,
  outQuantity: num,
  closing: num,
  openingValue: num.default(0),
  inValue: num.default(0),
  outValue: num.default(0),
  closingValue: num.default(0),
})

export const beMovementSummarySchema = z.object({
  branchId: z.string().nullish(),
  fromDate: z.string(),
  toDate: z.string(),
  rows: z.array(beMovementSummaryRowSchema),
  // BE trước T8 không trả byBranch → mảng rỗng.
  byBranch: z.array(beMovementSummaryBranchRowSchema).default([]),
})
export type BeMovementSummary = z.infer<typeof beMovementSummarySchema>

export function toFeMovementSummary(s: BeMovementSummary): MovementSummary {
  return {
    branchId: s.branchId ?? null,
    fromDate: s.fromDate,
    toDate: s.toDate,
    rows: s.rows.map(({ productId, productCode, productName, inQuantity, outQuantity, ...rest }) => ({
      drugId: productId,
      drugCode: productCode,
      drugName: productName,
      inQty: inQuantity,
      outQty: outQuantity,
      ...rest,
    })),
    byBranch: s.byBranch.map(({ inQuantity, outQuantity, ...rest }) => ({
      inQty: inQuantity,
      outQty: outQuantity,
      ...rest,
    })),
  }
}
