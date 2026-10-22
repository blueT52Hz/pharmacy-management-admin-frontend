import type {
  CreateDisposalInput,
  CreateInternalUseInput,
  CreatePurchaseReturnInput,
} from '@/api/contract'
import type { BeAdjustmentType } from './be-adjustment-adapter'

/**
 * Form FE → body `POST /stock-adjustment`. BE `forbidNonWhitelisted` (400): CHỈ gửi trường trong DTO
 * (`branchId, type, supplierId?, reason, note?, items[{batchId, actualQuantity? | quantity?, reason?}]`).
 * Không gửi code / ngày / issuerId / returnerId / receiverId / typeId / itemNotes / goodsReceiptId / returnPrice /
 * discount* / refundExpenses / supplierPaid / payMethod / drugIds. `lotId` của form BE = id lô BE (`batchId`).
 * Thiếu lý do / số đếm / NCC → ném `Error` tiếng Việt (UI đã chặn, đây là lớp phòng thủ).
 */

export interface BeAdjustmentItemPayload {
  batchId: string
  actualQuantity?: number
  quantity?: number
  reason?: string
}

export interface BeAdjustmentPayload {
  branchId: string
  type: BeAdjustmentType
  supplierId?: string
  reason: string
  note?: string
  items: BeAdjustmentItemPayload[]
}

/** Chuỗi rỗng/khoảng trắng → undefined để không gửi trường rỗng. */
const text = (v?: string) => v?.trim() || undefined

function requireReason(reason: string | undefined): string {
  const r = text(reason)
  if (!r) throw new Error('Nhập lý do (bắt buộc)')
  if (r.length > 1000) throw new Error('Lý do tối đa 1000 ký tự')
  return r
}

/** Lý do dòng ≤500 (DTO); cắt kèm lỗi rõ thay vì để BE trả 400 chung chung. */
function lineReason(v?: string): string | undefined {
  const r = text(v)
  if (r && r.length > 500) throw new Error('Lý do/ghi chú của dòng tối đa 500 ký tự')
  return r
}

/** `itemNotes[drugId]` (R8) → `reason` mọi dòng lô của thuốc đó. */
const noteOf = (notes: Record<string, string> | undefined, drugId?: string) =>
  drugId ? lineReason(notes?.[drugId]) : undefined

/** Kiểm kê: chỉ `actualQuantity` (không gửi `quantity` — BE tự tính chênh lệch, gửi là 400). */
export function toBeStockTakeCreate(input: {
  branchId: string
  reason: string
  note?: string
  lines: { lotId: string; countedQty: number | null; reason?: string }[]
}): BeAdjustmentPayload {
  if (!input.lines.length) throw new Error('Phiếu chưa có hàng nào')
  return {
    branchId: input.branchId,
    type: 'STOCK_TAKE',
    reason: requireReason(input.reason),
    note: text(input.note),
    items: input.lines.map((l) => {
      if (l.countedQty === null || !Number.isInteger(l.countedQty) || l.countedQty < 0) {
        throw new Error('Mọi lô phải có số đếm thực tế (số nguyên ≥ 0)')
      }
      return { batchId: l.lotId, actualQuantity: l.countedQty, reason: lineReason(l.reason) }
    }),
  }
}

/** `drugOf(lotId)` tra thuốc của lô để gắn `itemNotes` → `reason` dòng (form có sẵn lô → thuốc). */
export type BeLotDrugResolver = (lotId: string) => string | undefined

function outboundItems(
  lines: { lotId: string; qty: number }[],
  notes: Record<string, string> | undefined,
  drugOf: BeLotDrugResolver | undefined,
  sign: 1 | -1
): BeAdjustmentItemPayload[] {
  if (!lines.length) throw new Error('Phiếu chưa có hàng nào')
  return lines.map((l) => {
    if (!Number.isInteger(l.qty) || l.qty <= 0) throw new Error('Số lượng phải là số nguyên lớn hơn 0')
    return { batchId: l.lotId, quantity: sign * l.qty, reason: noteOf(notes, drugOf?.(l.lotId)) }
  })
}

/** Xuất huỷ: `quantity` DƯƠNG = số đưa ra khỏi kho. */
export function toBeDisposalCreate(input: CreateDisposalInput, drugOf?: BeLotDrugResolver): BeAdjustmentPayload {
  return {
    branchId: input.branchId,
    type: 'DISPOSE',
    reason: requireReason(input.reason),
    note: text(input.note),
    items: outboundItems(input.lines, input.itemNotes, drugOf, 1),
  }
}

/** Xuất nội bộ = `OTHER`, `quantity` ÂM (delta có dấu). */
export function toBeInternalUseCreate(input: CreateInternalUseInput, drugOf?: BeLotDrugResolver): BeAdjustmentPayload {
  return {
    branchId: input.branchId,
    type: 'OTHER',
    reason: requireReason(input.reason),
    note: text(input.note),
    items: outboundItems(input.lines, undefined, drugOf, -1),
  }
}

/** Trả NCC: `RETURN_TO_SUPPLIER` + `supplierId` bắt buộc, `quantity` DƯƠNG. Tiền/giảm giá/chi phí không gửi. */
export function toBePurchaseReturnCreate(input: CreatePurchaseReturnInput, drugOf?: BeLotDrugResolver): BeAdjustmentPayload {
  if (!input.supplierId) throw new Error('Chọn nhà cung cấp cho phiếu trả hàng')
  return {
    branchId: input.branchId,
    type: 'RETURN_TO_SUPPLIER',
    supplierId: input.supplierId,
    reason: requireReason(input.reason),
    note: text(input.note),
    items: outboundItems(input.lines, input.itemNotes, drugOf, 1),
  }
}
