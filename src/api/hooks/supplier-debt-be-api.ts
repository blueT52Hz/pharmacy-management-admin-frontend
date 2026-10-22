import type { OpenReceipt, PaymentAllocation, SupplierLedgerRow } from '@/api/contract'
import { beReceiptSummarySchema, type BeReceiptSummary } from '@/api/adapters/be-goods-receipt-adapter'
import { api } from '@/api/client'
import { getApiError } from '@/lib/get-api-error'
import { fetchAllBePages } from './be-fetch-all-pages'
import { beReceiptDetailRaw, beUpdateReceiptPayment } from './goods-receipts-be-api'

/**
 * Công nợ NCC chế độ BE (đợt 4, Phần C): BE không có sổ nợ/phiếu chi → tính phía FE từ phiếu nhập BE.
 * Nợ = Σ(total − paid) phiếu CONFIRMED; thanh toán = PATCH /goods-receipt/:id/payment từng phiếu.
 */

export interface SupplierTotals {
  totalPurchase: number
  currentDebt: number
}

/** Còn nợ của một phiếu (không âm). */
const remainingOf = (r: Pick<BeReceiptSummary, 'totalAmount' | 'paidAmount'>) => Math.max(r.totalAmount - r.paidAmount, 0)

/**
 * Tổng mua / Nợ của mọi NCC trong phạm vi người gọi (R11): một truy vấn gom phiếu CONFIRMED (≤50 trang).
 * `range` (YYYY-MM-DD) → fromDate/toDate của BE (lọc theo ngày lập phiếu).
 */
export async function beSupplierTotals(range?: { from?: string; to?: string }): Promise<Map<string, SupplierTotals>> {
  const rows = await fetchAllBePages('/goods-receipt', beReceiptSummarySchema, {
    status: 'CONFIRMED',
    fromDate: range?.from || undefined,
    toDate: range?.to || undefined,
  })
  const map = new Map<string, SupplierTotals>()
  for (const r of rows) {
    const cur = map.get(r.supplier.id) ?? { totalPurchase: 0, currentDebt: 0 }
    cur.totalPurchase += r.totalAmount
    cur.currentDebt += remainingOf(r)
    map.set(r.supplier.id, cur)
  }
  return map
}

/** Mọi phiếu của NCC (mọi trạng thái; nơi dùng tự lọc). */
const supplierReceipts = (supplierId: string) =>
  fetchAllBePages('/goods-receipt', beReceiptSummarySchema, { supplierId, sort: 'createdAt:asc' })

/** Id dòng "Đã trả (luỹ kế)" tổng hợp — UI nhận biết để bọc BeMissing, không mở chi tiết. */
export const PAID_ROW_PREFIX = 'paid:'
export const isAggregatedPaidRow = (r: Pick<SupplierLedgerRow, 'id'>) => r.id.startsWith(PAID_ROW_PREFIX)

/** Dòng sổ nợ đủ (cũ → mới, đã có `balanceAfter`). Phiếu CONFIRMED + CANCELLED đã có `confirmedAt` (R12). */
export async function beSupplierLedgerAll(supplierId: string): Promise<SupplierLedgerRow[]> {
  const receipts = (await supplierReceipts(supplierId)).filter(
    (r) => r.status === 'CONFIRMED' || (r.status === 'CANCELLED' && r.confirmedAt)
  )
  type Raw = Omit<SupplierLedgerRow, 'balanceAfter'>
  const raws: Raw[] = []
  for (const r of receipts) {
    const cancelled = r.status === 'CANCELLED'
    raws.push({
      kind: 'receipt', id: r.id, code: r.code, at: r.confirmedAt ?? r.createdAt, amount: r.totalAmount,
      status: cancelled ? 'cancelled' : 'completed',
    })
    // Dòng thanh toán luỹ kế: chỉ phiếu còn hiệu lực có paid > 0. BE không có chứng từ chi → mã/mốc là giả (UI bọc BeMissing).
    if (!cancelled && r.paidAmount > 0) {
      raws.push({ kind: 'payment', id: `${PAID_ROW_PREFIX}${r.id}`, code: r.code, at: r.updatedAt ?? r.confirmedAt ?? r.createdAt, amount: -r.paidAmount, status: 'completed' })
    }
  }
  // Cũ → mới; cùng mốc thì nhập hàng trước thanh toán.
  raws.sort((a, b) => a.at.localeCompare(b.at) || (a.kind === 'receipt' ? -1 : 1) - (b.kind === 'receipt' ? -1 : 1))
  let balance = 0
  return raws.map((r) => {
    if (r.status === 'completed') balance += r.amount
    return { ...r, balanceAfter: balance }
  })
}

/** Một trang sổ nợ (mới nhất trước); lọc `kind` SAU khi tính số dư (như mock). */
export async function beSupplierLedger(supplierId: string, page: number, kind?: SupplierLedgerRow['kind'], pageSize = 10) {
  const all = (await beSupplierLedgerAll(supplierId)).reverse().filter((r) => !kind || r.kind === kind)
  return { items: all.slice((page - 1) * pageSize, page * pageSize), total: all.length, page, pageSize }
}

/** Phiếu CONFIRMED còn nợ (cũ trước) + trần trả = Σ còn nợ. */
export async function beOpenReceipts(supplierId: string): Promise<{ items: OpenReceipt[]; payCap: number }> {
  const items = (await supplierReceipts(supplierId))
    .filter((r) => r.status === 'CONFIRMED' && remainingOf(r) > 0)
    .sort((a, b) => (a.receivedAt ?? a.createdAt).localeCompare(b.receivedAt ?? b.createdAt))
    .map((r): OpenReceipt => ({
      id: r.id, code: r.code, receiptDate: r.receivedAt ?? r.createdAt, branchName: r.branch.name,
      totalAmount: r.totalAmount, paidAmount: r.paidAmount, remaining: remainingOf(r),
    }))
  return { items, payCap: items.reduce((s, r) => s + r.remaining, 0) }
}

export interface AllocationResult {
  /** Mã phiếu đã ghi thành công. */
  done: string[]
  failed: { receiptId: string; code: string; message: string }[]
}

/**
 * Thanh toán phân bổ (R13): tuần tự từng phiếu — đọc lại detail (paidAmount mới nhất) rồi PATCH tổng mới.
 * Không nguyên tử: phiếu lỗi được ghi vào `failed`, các phiếu còn lại vẫn xử lý tiếp.
 */
export async function beAllocatePayment(allocations: PaymentAllocation[]): Promise<AllocationResult> {
  const result: AllocationResult = { done: [], failed: [] }
  for (const a of allocations) {
    let code = a.receiptId
    try {
      const cur = await beReceiptDetailRaw(a.receiptId)
      code = cur.code
      const next = cur.paidAmount + a.amount
      if (cur.status !== 'CONFIRMED') throw new Error('Phiếu không ở trạng thái đã xác nhận')
      if (next > cur.totalAmount) throw new Error(`Vượt số còn nợ của phiếu (còn ${remainingOf(cur).toLocaleString('vi-VN')})`)
      await beUpdateReceiptPayment(a.receiptId, next)
      result.done.push(code)
    } catch (e) {
      result.failed.push({
        receiptId: a.receiptId, code, message: getApiError(e)?.message ?? (e instanceof Error ? e.message : 'Đã có lỗi xảy ra!'),
      })
    }
  }
  return result
}
