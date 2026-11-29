import { z } from 'zod'
import { beDqgLockSchema, toFeDqgLock } from '@/api/contract/dqg'
import type { InTransitRow, StockTransferDetail, TransferStatus } from '@/api/contract'
import { BE_NO_EXPIRY, DEFAULT_LOT_NUMBER, NO_EXPIRY } from '@/lib/default-lot'

/**
 * Phiếu điều chuyển BE (`/transfer`) → view model FE (đọc). Shape suy từ select của repository BE
 * (DB chưa có phiếu mẫu). Số parse `z.coerce.number()`. Danh sách không có dòng hàng → FE tải chi tiết từng phiếu.
 */
const idName = z.object({ id: z.string(), code: z.string().nullish(), name: z.string() })
const userBrief = z.object({ id: z.string(), fullName: z.string() }).nullish()
const beStatus = z.enum(['PENDING', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED'])

export const beTransferSummarySchema = z.object({
  id: z.string(),
  code: z.string(),
  status: beStatus,
  shippedAt: z.string().nullish(),
  receivedAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  createdAt: z.string(),
  updatedAt: z.string().nullish(),
  fromBranch: idName,
  toBranch: idName,
  _count: z.object({ items: z.number() }).optional(),
  ...beDqgLockSchema,
})
export type BeTransferSummary = z.infer<typeof beTransferSummarySchema>

const beTransferItemSchema = z.object({
  id: z.string(),
  quantity: z.coerce.number(),
  note: z.string().nullish(),
  batchId: z.string(),
  toBatchId: z.string().nullish(),
  receivedQuantity: z.coerce.number().nullish(),
  varianceReason: z.string().nullish(),
  product: z.object({ id: z.string(), code: z.string().nullish(), name: z.string() }),
  batch: z.object({ id: z.string(), batchNumber: z.string(), expiryDate: z.string() }),
})
export type BeTransferItem = z.infer<typeof beTransferItemSchema>

export const beTransferDetailSchema = beTransferSummarySchema.extend({
  fromBranchId: z.string(),
  toBranchId: z.string(),
  note: z.string().nullish(),
  cancelReason: z.string().nullish(),
  createdByUser: userBrief,
  shippedByUser: userBrief,
  receivedByUser: userBrief,
  cancelledByUser: userBrief,
  items: z.array(beTransferItemSchema),
})
export type BeTransferDetail = z.infer<typeof beTransferDetailSchema>

const FE_STATUS: Record<z.infer<typeof beStatus>, TransferStatus> = {
  PENDING: 'pending', IN_TRANSIT: 'in_transit', RECEIVED: 'received', CANCELLED: 'cancelled',
}

/** Lô `KHONG-LO` → không hạn (NO_EXPIRY), số lô giữ `KHONG-LO` (như FE hiểu lô mặc định); còn lại cắt ngày YYYY-MM-DD. */
function lotView(batch: BeTransferItem['batch']) {
  const date = batch.expiryDate.slice(0, 10)
  const noLot = batch.batchNumber === DEFAULT_LOT_NUMBER
  return {
    lotNumber: batch.batchNumber, // KHONG-LO giữ nguyên: UI hiện "Không theo lô" qua formatLotNumber
    expDate: noLot || date === BE_NO_EXPIRY ? NO_EXPIRY : date,
  }
}

/** Phiếu BE → `StockTransferDetail`. Duyệt FE ↔ gửi hàng BE; BE không có `draft`. */
export function toFeTransferDetail(raw: BeTransferDetail): StockTransferDetail {
  const received = raw.status === 'RECEIVED'
  return {
    id: raw.id,
    code: raw.code,
    fromBranchId: raw.fromBranchId,
    toBranchId: raw.toBranchId,
    status: FE_STATUS[raw.status],
    ...toFeDqgLock(raw),
    requestedAt: raw.createdAt,
    approvedAt: raw.shippedAt ?? undefined,
    receivedAt: raw.receivedAt ?? undefined,
    createdBy: raw.createdByUser?.id ?? 'be-unknown',
    approvedBy: raw.shippedByUser?.id,
    note: raw.note ?? undefined,
    cancelReason: raw.cancelReason ?? undefined,
    cancelledAt: raw.cancelledAt ?? undefined,
    createdByName: raw.createdByUser?.fullName,
    shippedByName: raw.shippedByUser?.fullName,
    receivedByName: raw.receivedByUser?.fullName,
    cancelledByName: raw.cancelledByUser?.fullName,
    lines: raw.items.map((it) => ({
      id: it.id,
      transferId: raw.id,
      drugId: it.product.id,
      lotId: it.batchId,
      qtyInBase: it.quantity,
      // BE ghi số thực nhận từng dòng (phiếu nhận trước khi có cột: = SL gửi).
      qtyReceived: received ? (it.receivedQuantity ?? it.quantity) : undefined,
      varianceReason: it.varianceReason ?? undefined,
      drugCode: it.product.code ?? undefined,
      drugName: it.product.name,
      note: it.note ?? undefined,
      ...lotView(it.batch),
    })),
  }
}

/** F10: bản tóm tắt danh sách → dòng bảng (chưa có dòng hàng; số dòng lấy từ `_count`). */
export function toFeTransferSummaryRow(raw: BeTransferSummary): StockTransferDetail {
  return {
    id: raw.id,
    code: raw.code,
    fromBranchId: raw.fromBranch.id,
    toBranchId: raw.toBranch.id,
    status: FE_STATUS[raw.status],
    ...toFeDqgLock(raw),
    requestedAt: raw.createdAt,
    approvedAt: raw.shippedAt ?? undefined,
    receivedAt: raw.receivedAt ?? undefined,
    cancelledAt: raw.cancelledAt ?? undefined,
    createdBy: 'be-unknown',
    lines: [],
    summaryItemCount: raw._count?.items ?? 0,
  }
}

/** Phiếu IN_TRANSIT → dòng hàng đi đường của chi nhánh `branchId` (gửi đi = outgoing, gửi đến = incoming). */
export function toFeInTransitRows(raw: BeTransferDetail, branchId: string): InTransitRow[] {
  const direction = raw.fromBranchId === branchId ? 'outgoing' : 'incoming'
  return raw.items.map((it) => ({
    transferId: raw.id,
    transferCode: raw.code,
    direction,
    fromBranchId: raw.fromBranchId,
    toBranchId: raw.toBranchId,
    drugId: it.product.id,
    drugName: it.product.name,
    ...lotView(it.batch),
    qtyInBase: it.quantity,
  }))
}
