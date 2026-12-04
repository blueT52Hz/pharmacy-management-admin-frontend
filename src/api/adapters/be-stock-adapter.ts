import { z } from 'zod'
import {
  BE_MOVEMENT_TYPE_TO_FE,
  STOCK_REF_TYPE_LABELS,
  batchStatusSchema,
  type DrugBranchStockRow,
  type DrugLotRow,
  type Lot,
  type ProductStockRow,
  type StockBatchRow,
  type StockLedgerRow,
} from '@/api/contract'
import { DEFAULT_LOT_MFG, DEFAULT_LOT_NUMBER, NO_EXPIRY } from '@/lib/default-lot'

/**
 * Tồn kho BE (`/stock/*`) → view model FE (đợt 5). Số parse `z.coerce.number()` (an toàn dù BE trả chuỗi);
 * trường nullable BE dùng `nullish()`. Id lô BE chỉ dùng trong màn BE — ánh xạ sang store mock luôn theo
 * `(productId, batchNumber)` (cầu nối kho), không theo id này.
 */
const num = z.coerce.number()
const idName = z.object({ id: z.string(), code: z.string().nullish(), name: z.string() })

/** Lô view — dùng chung `/stock/batches`, `/stock/batches/:id`, `/stock/reports/near-expiry`. */
export const beStockBatchViewSchema = z.object({
  id: z.string(),
  batchNumber: z.string(),
  manufacturingDate: z.string().nullish(),
  expiryDate: z.string(),
  quantityOnHand: num,
  reservedQuantity: num,
  availableQuantity: num,
  /** `null` khi người xem không có quyền xem giá nhập (BE 20/11, K8). */
  importPrice: num.nullable(),
  status: batchStatusSchema,
  blockedReason: z.string().nullish(),
  blockedAt: z.string().nullish(),
  blockedByUser: z.object({ id: z.string(), fullName: z.string() }).nullish(),
  branch: idName,
  product: z.object({
    id: z.string(),
    code: z.string().nullish(),
    name: z.string(),
    baseUnit: z.object({ id: z.string(), name: z.string() }),
  }),
  supplier: idName.nullish(),
  isSellable: z.boolean(),
})
export type BeStockBatchView = z.infer<typeof beStockBatchViewSchema>

/** Dòng `/stock/products` (gộp theo chi nhánh + hàng, chỉ hàng đã có lô). */
export const beProductStockSchema = z.object({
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
  isLow: z.boolean(),
})
export type BeProductStock = z.infer<typeof beProductStockSchema>

/** Dòng `/stock/movements`. `quantity` có dấu; `balanceAfter` theo lô. */
export const beStockMovementSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  type: z.string(),
  /** Loại hiển thị (9 giá trị, không có ADJUST). BE cũ chưa trả → suy từ `type` ở `toFeLedgerRow`. */
  ledgerType: z.string().nullish(),
  quantity: num,
  balanceAfter: num,
  /** BE 20/11 (B5): tồn THUỐC (mọi lô) của chi nhánh ngay sau bút toán — tính cùng ảnh chụp với trang. */
  productBalanceAfter: num.nullish(),
  unitCost: num.nullish(),
  refType: z.string(),
  refId: z.string(),
  refCode: z.string().nullish(),
  note: z.string().nullish(),
  branch: idName,
  product: idName,
  batch: z.object({ id: z.string(), batchNumber: z.string(), expiryDate: z.string().nullish() }),
  createdByUser: z.object({ id: z.string(), fullName: z.string() }).nullish(),
})
export type BeStockMovement = z.infer<typeof beStockMovementSchema>

/** Trang sổ kho cursor: `nextCursor` null khi hết. */
export const beMovementsPageSchema = z.object({
  items: z.array(beStockMovementSchema),
  nextCursor: z.string().nullish(),
})

/** PATCH `/stock/batches/:id/status` — không có số lượng (caller GET lô sau đó nếu cần). */
export const beBatchStatusResultSchema = z.object({
  id: z.string(),
  branchId: z.string(),
  productId: z.string(),
  batchNumber: z.string(),
  status: batchStatusSchema,
})
export type BeBatchStatusResult = z.infer<typeof beBatchStatusResultSchema>

/** POST `/stock/batches/recall`. */
export const beRecallResultSchema = z.object({
  affected: z.number(),
  batches: z.array(z.object({ id: z.string(), branchId: z.string() })),
})
export type BeRecallResult = z.infer<typeof beRecallResultSchema>

const dateOnly = (v: string) => v.slice(0, 10)

/** Lô BE → `Lot` FE. `KHONG-LO` → lô mặc định (hạn/NSX canh gác như mock). */
function toFeLot(raw: BeStockBatchView): Lot {
  const isDefault = raw.batchNumber === DEFAULT_LOT_NUMBER
  return {
    id: raw.id,
    drugId: raw.product.id,
    lotNumber: raw.batchNumber,
    mfgDate: isDefault ? DEFAULT_LOT_MFG : raw.manufacturingDate ? dateOnly(raw.manufacturingDate) : '',
    expDate: isDefault ? NO_EXPIRY : dateOnly(raw.expiryDate),
    isDefault,
  }
}

export function toFeStockBatchRow(raw: BeStockBatchView): StockBatchRow {
  return {
    branchId: raw.branch.id,
    lot: toFeLot(raw),
    drugId: raw.product.id,
    drugCode: raw.product.code ?? '',
    drugName: raw.product.name,
    baseUnitName: raw.product.baseUnit.name,
    qtyOnHand: raw.quantityOnHand,
    be: {
      batchId: raw.id,
      status: raw.status,
      reservedQty: raw.reservedQuantity,
      availableQty: raw.isSellable ? raw.availableQuantity : 0, // lô bị khoá/thu hồi: không bán được
      isSellable: raw.isSellable,
      importPrice: raw.importPrice,
      supplierName: raw.supplier?.name ?? null,
      blockedReason: raw.blockedReason ?? null,
      blockedAt: raw.blockedAt ?? null,
      blockedByName: raw.blockedByUser?.fullName ?? null,
    },
  }
}

/** Lô còn tồn của chi nhánh → dòng tab Lô chi tiết thuốc (có trạng thái lô). */
export const toFeDrugLotRow = (raw: BeStockBatchView): DrugLotRow => ({
  lot: toFeLot(raw),
  qtyOnHand: raw.quantityOnHand,
  status: raw.status,
})

export function toFeProductStockRow(raw: BeProductStock): ProductStockRow {
  return {
    branchId: raw.branchId,
    branchCode: raw.branchCode,
    drugId: raw.productId,
    drugCode: raw.productCode,
    drugName: raw.productName,
    onHand: raw.onHand,
    reserved: raw.reserved,
    sellable: raw.sellable,
    nearestExpiry: raw.nearestExpiry ? dateOnly(raw.nearestExpiry) : null,
    minStockLevel: raw.minStockLevel ?? 0,
    isLow: raw.isLow,
  }
}

/** Tồn theo chi nhánh của một hàng. BE chỉ có mã chi nhánh → component tra tên qua `useBranches`. */
export const toFeBranchStockRow = (raw: BeProductStock): DrugBranchStockRow => ({
  branchId: raw.branchId,
  branchName: raw.branchCode,
  qtyOnHand: raw.onHand,
  reserved: raw.reserved,
  sellable: raw.sellable,
  minStockLevel: raw.minStockLevel ?? 0,
  isLow: raw.isLow,
})

export function toFeLedgerRow(raw: BeStockMovement): StockLedgerRow {
  return {
    id: raw.id,
    occurredAt: raw.createdAt,
    // Tồn đầu BE là IMPORT tham chiếu OPENING_STOCK → loại `opening` của FE. Loại lạ (BE thêm sau) → điều chỉnh.
    type: raw.refType === 'OPENING_STOCK' ? 'opening' : (BE_MOVEMENT_TYPE_TO_FE[raw.type] ?? 'adjustment'),
    ledgerType: raw.ledgerType ?? (raw.type === 'ADJUST' ? 'STOCK_TAKE' : raw.type),
    refType: raw.refType,
    refLabel: STOCK_REF_TYPE_LABELS[raw.refType] ?? raw.refType,
    refId: raw.refId,
    refCode: raw.refCode ?? null,
    branchId: raw.branch.id,
    drugId: raw.product.id,
    drugCode: raw.product.code ?? '',
    drugName: raw.product.name,
    batchId: raw.batch.id,
    lotNumber: raw.batch.batchNumber,
    qtyDelta: raw.quantity,
    balanceAfter: raw.balanceAfter,
    productBalanceAfter: raw.productBalanceAfter ?? null,
    unitCost: raw.unitCost ?? null,
    createdByName: raw.createdByUser?.fullName ?? '',
    note: raw.note ?? '',
  }
}
