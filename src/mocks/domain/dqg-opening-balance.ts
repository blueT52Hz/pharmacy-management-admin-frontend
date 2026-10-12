import { store } from '@/mocks/store'
import { toDqgDateTime } from './dqg-draft-builders'
import { createTransaction } from './dqg-transaction'
import type { DqgDraftItem } from './dqg-types'

/**
 * Chi nhánh đã có phiếu tồn đầu kỳ đã gửi (DQG đã tiếp nhận / đang xử lý / hoàn tất)?
 * `not_sent` thành `skipped` lúc kết nối lại; `rejected`/`error` là DQG chưa ghi nhận.
 */
export function hasSentOpeningBalance(branchId: string): boolean {
  return store.dqgTransactions.some(
    (t) =>
      t.branchId === branchId &&
      t.draft.reason === 'opening-balance' &&
      (t.status === 'accepted' || t.status === 'processing' || t.status === 'completed')
  )
}

/**
 * Tồn đầu kỳ khi liên kết tài khoản CSDL Dược: một `stock-in` với
 * `reason = opening-balance` (bảng mã lý do nhập, spec tr.42) từ tồn theo lô
 * HIỆN TẠI của chi nhánh. Xếp hàng `not_sent` như mọi chứng từ khác: thuốc chưa
 * ghép mã thì lúc gửi báo UNMAPPED_DRUGS, ghép xong gửi lại được.
 *
 * Không có giá vốn theo lô nên bỏ `price` (optional trong payload).
 * Chưa xác minh: opening-balance có cần `practice_license_code` không (spec §2).
 */
export function enqueueOpeningBalance(
  branchId: string,
  now = Date.now()
): { txId: string; lineCount: number } | undefined {
  const items: DqgDraftItem[] = []
  for (const s of store.stockLevels) {
    if (s.branchId !== branchId || s.qtyOnHand <= 0) continue
    const drug = store.drugs.find((d) => d.id === s.drugId)
    const lot = store.lots.find((l) => l.id === s.lotId)
    if (!drug || !lot || drug.type !== 'drug') continue
    // Tồn lưu theo đơn vị gốc → gửi đơn vị gốc.
    items.push({
      drugId: s.drugId,
      unitId: drug.baseUnitId,
      quantity: s.qtyOnHand,
      batchNo: lot.lotNumber,
      expiryDate: lot.expDate,
    })
  }
  // Không có tồn thì không tạo phiếu rỗng.
  if (items.length === 0) return undefined

  const transactionDate = toDqgDateTime(new Date(now).toISOString())
  const branchCode = store.branches.find((b) => b.id === branchId)?.code ?? branchId
  // Kèm giờ phút giây: kết nối lại trong cùng ngày không trùng mã chứng từ.
  const code = `TDK-${branchCode}-${transactionDate.replace(/[-:T]/g, '').slice(0, 14)}`

  const rec = createTransaction('stock_in', `opening-${branchId}-${now}`, code, branchId, {
    transactionDate,
    reason: 'opening-balance',
    referenceNumber: code,
    note: 'Tồn đầu kỳ khi liên kết tài khoản CSDL Dược',
    items,
  })
  return { txId: rec.id, lineCount: items.length }
}
