import { store } from '@/mocks/store'
import { createTransaction } from './dqg-transaction'
import type { DqgDraft, DqgDraftItem } from './dqg-types'

/**
 * Dựng nháp liên thông từ chứng từ vừa được xác nhận, rồi xếp vào hàng đợi
 * ở trạng thái `not_sent`. Map field: docs/dqg-field-mapping.md mục 7.
 *
 * Nháp dùng id NỘI BỘ; mã quốc gia tra lúc gửi (dqg-payload.ts).
 */

const HANOI_OFFSET_MS = 7 * 60 * 60 * 1000

/** Instant ISO (UTC) → datetime của spec: YYYY-MM-DDThh:mm:ss, giờ Hà Nội (tr.41). */
export const toDqgDateTime = (iso: string): string =>
  new Date(Date.parse(iso) + HANOI_OFFSET_MS).toISOString().slice(0, 19)

/**
 * Chỉ cho chứng từ lưu NGÀY (phiếu nhập cũ: receiptDate 'YYYY-MM-DD'); spec cần cả giờ → ghép 00:00:00.
 * receiptDate mới là ISO datetime → dùng toDqgDateTime (xem enqueueStockIn).
 * Chứng từ lưu thời điểm ISO (hoá đơn, phiếu kiểm kho) dùng toDqgDateTime.
 * Giả định chưa xác minh (docs/dqg-field-mapping.md, điểm #15).
 */
const dateToDqgDateTime = (date: string): string => `${date.slice(0, 10)}T00:00:00`

const round2 = (n: number) => Math.round(n * 100) / 100

/** Phiếu nhập → `stock-in`, `reason = supplier` (spec tr.22-25, 42). */
export function enqueueStockIn(receiptId: string): void {
  const receipt = store.goodsReceipts.find((r) => r.id === receiptId)
  if (!receipt) return

  // Hàng hóa thường (type 'goods') không liên thông DQG → bỏ dòng.
  const drugIds = new Set(store.drugs.filter((d) => d.type === 'drug').map((d) => d.id))
  const items: DqgDraftItem[] = store.goodsReceiptLines
    .filter((l) => l.receiptId === receiptId && drugIds.has(l.drugId))
    .map((l) => ({
      drugId: l.drugId,
      unitId: l.unitId,
      quantity: l.qty,
      batchNo: l.lotNumber,
      expiryDate: l.expDate,
      price: l.unitCost,
    }))

  const draft: DqgDraft = {
    transactionDate: receipt.receiptDate.length > 10 ? toDqgDateTime(receipt.receiptDate) : dateToDqgDateTime(receipt.receiptDate),
    reason: 'supplier',
    referenceNumber: receipt.code,
    note: receipt.note,
    items,
  }
  if (items.length === 0) return
  createTransaction('stock_in', receipt.id, receipt.code, receipt.branchId, draft)
}

/**
 * Hoá đơn bán lẻ → `stock-out`, `reason = sale-retail` (spec tr.28-31, 42).
 * Spec v1.1 không có API hoá đơn riêng (đã xoá `/invoices`, tr.3).
 *
 * !!! RÀNG BUỘC QUYỀN RIÊNG TƯ — ĐỌC TRƯỚC KHI SỬA HÀM NÀY !!!
 * Payload xuất kho TUYỆT ĐỐI KHÔNG được chứa dữ liệu cá nhân của khách hàng:
 * không `customerId`, không tên, số điện thoại, địa chỉ. Hoá đơn của ta có
 * `customerId` nên đây là chỗ DỄ vô tình thêm vào nhất. Cũng KHÔNG đưa
 * `order.note` (ghi chú tự do, có thể chứa tên/SĐT khách) và `interactionOverride`.
 * Vì vậy hàm chỉ đọc đúng 4 thứ từ hoá đơn: mã, giờ bán, id (để tìm dòng) và
 * chi nhánh — không truyền nguyên đối tượng `SalesOrder` đi đâu cả.
 * Một khi gửi, DQG không có API xoá: dữ liệu khách lỡ gửi lên là mất vĩnh viễn.
 */
export function enqueueStockOut(orderId: string): void {
  const order = store.salesOrders.find((o) => o.id === orderId)
  if (!order) return
  const { id, code, soldAt, branchId } = order

  const items: DqgDraftItem[] = []
  for (const line of store.salesOrderLines.filter((l) => l.orderId === id)) {
    const drug = store.drugs.find((d) => d.id === line.drugId)
    // Hàng hóa thường không liên thông DQG → bỏ dòng.
    if (drug?.type === 'goods') continue
    const conv = store.drugUnitConversions.find(
      (c) => c.drugId === line.drugId && c.unitId === line.unitId
    )
    // Một dòng bán có thể rút từ nhiều lô FEFO; `batch_no` bắt buộc nên mỗi lô là một dòng.
    for (const a of store.salesOrderAllocations.filter((x) => x.lineId === line.id)) {
      const lot = store.lots.find((l) => l.id === a.lotId)
      const base = { drugId: line.drugId, batchNo: lot?.lotNumber ?? '', expiryDate: lot?.expDate ?? '' }
      if (conv && a.qtyInBase % conv.factor === 0) {
        // Chia hết: gửi theo đơn vị người bán đã chọn.
        items.push({
          ...base, unitId: line.unitId,
          quantity: a.qtyInBase / conv.factor, price: line.unitPrice,
        })
      } else if (drug) {
        // Lẻ (vd 3 viên của một hộp): gửi theo đơn vị gốc, giá chia theo hệ số.
        // Giả định chưa xác minh (docs/dqg-field-mapping.md, điểm #4).
        items.push({
          ...base, unitId: drug.baseUnitId, quantity: a.qtyInBase,
          price: round2(conv ? line.unitPrice / conv.factor : line.unitPrice),
        })
      }
    }
  }

  const draft: DqgDraft = {
    transactionDate: toDqgDateTime(soldAt),
    reason: 'sale-retail',
    referenceNumber: code,
    // CỐ Ý không có `note`. Xem ràng buộc quyền riêng tư ở trên.
    items,
  }
  if (items.length === 0) return
  createTransaction('stock_out', id, code, branchId, draft)
}

/** Phiếu kiểm kê → `stock-taking` (spec tr.35-37). Không có `reason`. */
export function enqueueStockTaking(countId: string): void {
  const count = store.stockCounts.find((c) => c.id === countId)
  if (!count) return

  const items: DqgDraftItem[] = []
  for (const l of store.stockCountLines.filter((x) => x.countId === countId)) {
    const drug = store.drugs.find((d) => d.id === l.drugId)
    const lot = store.lots.find((x) => x.id === l.lotId)
    if (!drug || !lot || drug.type !== 'drug') continue
    // Số đếm nội bộ tính theo đơn vị gốc → gửi đơn vị gốc.
    // `quantity = actual_quantity`: spec có cả hai mà không phân biệt (điểm #8).
    const actual = l.countedQty ?? 0
    items.push({
      drugId: l.drugId,
      unitId: drug.baseUnitId,
      quantity: actual,
      batchNo: lot.lotNumber,
      expiryDate: lot.expDate,
      systemQuantity: l.systemQty,
      actualQuantity: actual,
    })
  }

  const draft: DqgDraft = {
    // countDate là thời điểm ISO (UTC) → đổi sang giờ Hà Nội, giữ giờ phút (không cắt về 00:00 ngày UTC).
    transactionDate: toDqgDateTime(count.countDate),
    referenceNumber: count.code,
    note: count.note,
    items,
  }
  if (items.length === 0) return
  createTransaction('stock_taking', count.id, count.code, count.branchId, draft)
}
