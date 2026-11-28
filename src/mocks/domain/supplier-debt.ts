import type { GoodsReceipt, OpenReceipt, SupplierLedgerRow, SupplierPayment } from '@/api/contract'
import { localDay } from '@/mocks/lib/local-day'
import { store } from '@/mocks/store'

/**
 * Công nợ NCC — MỌI con số nợ tính lại ở đây từ chứng từ (phiếu nhập đã xác nhận, phiếu thanh toán,
 * phiếu điều chỉnh). Không lưu số dư nên huỷ chứng từ là số tự đúng lại.
 * `branchOk`: chi nhánh user xem được — chỉ chứng từ ở đó mới tính.
 */
type BranchOk = (branchId: string) => boolean

const completedPayments = () => store.supplierPayments.filter((p) => p.status === 'completed')

/** Đã trả cho phiếu nhập = Σ phân bổ của các phiếu thanh toán chưa huỷ. */
export function receiptPaid(receiptId: string): number {
  let sum = 0
  for (const p of completedPayments()) for (const a of p.allocations) if (a.receiptId === receiptId) sum += a.amount
  return sum
}

/** Đã trả / còn nợ của phiếu nhập (chỉ phiếu đã xác nhận mới phát sinh nợ). */
export function receiptDebtInfo(r: GoodsReceipt): { paidAmount: number; debtAmount: number } {
  const paidAmount = receiptPaid(r.id)
  return { paidAmount, debtAmount: r.status === 'confirmed' ? Math.max(0, r.totalAmount - paidAmount) : 0 }
}

/**
 * Nợ hiện tại của mọi NCC trong phạm vi chi nhánh: nhập − trả (+ điều chỉnh nếu chainWide).
 * Điều chỉnh là chứng từ của CẢ CHUỖI (lập theo nợ toàn chuỗi) → chỉ người xem mọi chi nhánh mới tính;
 * user xem một phần chi nhánh thấy phần nợ của chi nhánh mình, không bị âm vì điều chỉnh toàn chuỗi.
 */
export function debtBySupplier(branchOk: BranchOk, chainWide: boolean): Map<string, number> {
  const debt = new Map<string, number>()
  const add = (id: string, v: number) => debt.set(id, (debt.get(id) ?? 0) + v)
  const receiptById = new Map(store.goodsReceipts.map((r) => [r.id, r]))
  for (const r of store.goodsReceipts) if (r.status === 'confirmed' && branchOk(r.branchId)) add(r.supplierId, r.totalAmount)
  for (const p of completedPayments()) {
    for (const a of p.allocations) {
      const r = receiptById.get(a.receiptId)
      if (r && branchOk(r.branchId)) add(p.supplierId, -a.amount)
    }
  }
  // Trả hàng nhập: giảm nợ đúng phần "Tính vào công nợ", theo chi nhánh của phiếu trả.
  for (const r of store.purchaseReturns) {
    if (r.status === 'completed' && branchOk(r.branchId)) add(r.supplierId, -r.debtAmount)
  }
  if (chainWide) {
    for (const d of store.supplierDebtAdjustments) if (d.status === 'completed') add(d.supplierId, d.delta)
  }
  return debt
}

export const supplierDebt = (supplierId: string, branchOk: BranchOk, chainWide: boolean) =>
  debtBySupplier(branchOk, chainWide).get(supplierId) ?? 0

/** Sổ nợ NCC, mới nhất trước; balanceAfter cộng dồn theo thời gian, dòng huỷ không đổi số dư. */
export function supplierLedger(supplierId: string, branchOk: BranchOk, chainWide: boolean): SupplierLedgerRow[] {
  // created: lúc lập chứng từ — xếp phụ khi trùng thời gian (giờ nhập tay chỉ tới phút).
  // sortAt (tuỳ chọn): mốc xếp khác mốc hiển thị `at` (thanh toán không đứng trước phiếu nhập nó trả).
  type Row = Omit<SupplierLedgerRow, 'balanceAfter'> & { created: string; sortAt?: string }
  const rows: Row[] = []
  const receiptById = new Map(store.goodsReceipts.map((r) => [r.id, r]))
  for (const r of store.goodsReceipts) {
    if (r.supplierId !== supplierId || r.status !== 'confirmed' || !branchOk(r.branchId)) continue
    // Fallback đổi ra ISO để so cùng định dạng với các mốc khác (M4).
    const at = r.confirmedAt ?? new Date(r.receiptDate.length <= 10 ? `${r.receiptDate}T00:00:00` : r.receiptDate).toISOString()
    rows.push({ kind: 'receipt', id: r.id, code: r.code, at, amount: r.totalAmount, status: 'completed', created: at })
  }
  for (const p of store.supplierPayments) {
    if (p.supplierId !== supplierId) continue
    const amount = p.allocations.reduce((s, a) => {
      const r = receiptById.get(a.receiptId)
      return r && branchOk(r.branchId) ? s + a.amount : s
    }, 0)
    // Mốc dòng thanh toán không sớm hơn lúc xác nhận các phiếu được trả (giờ nhập tay chỉ tới phút / lùi ngày)
    // → không có dòng trả đứng trước dòng nhập hàng mà nó trả, số dư không âm giả.
    // Chỉ dùng để XẾP; cột Thời gian / CSV vẫn hiện đúng ngày thanh toán (paidAt).
    // Không sớm hơn: lúc xác nhận các phiếu được trả, và lúc lập các phiếu điều chỉnh đã có trước nó (N2)
    // — điều chỉnh tính theo nợ tại lúc lập, chèn thanh toán lùi ngày vào trước sẽ làm lệch "Nợ sau điều chỉnh".
    const floors = [
      ...p.allocations.map((al) => receiptById.get(al.receiptId)?.confirmedAt ?? ''),
      ...store.supplierDebtAdjustments.filter((d) => d.supplierId === supplierId && d.createdAt < p.createdAt).map((d) => d.createdAt),
    ]
    const sortAt = floors.reduce((m, c) => (c > m ? c : m), p.paidAt)
    if (amount > 0)
      rows.push({ kind: 'payment', id: p.id, code: p.code, at: p.paidAt, amount: -amount, status: p.status, created: p.createdAt, sortAt })
  }
  for (const d of store.supplierDebtAdjustments) {
    if (d.supplierId !== supplierId || !chainWide) continue
    rows.push({ kind: 'adjustment', id: d.id, code: d.code, at: d.adjustedAt, amount: d.delta, status: d.status, created: d.createdAt })
  }
  // Phiếu trả đã từng Hoàn thành (có completedAt): còn hiệu lực hoặc đã huỷ sau đó. Phiếu tạm huỷ không vào sổ.
  for (const r of store.purchaseReturns) {
    if (r.supplierId !== supplierId || !r.completedAt || !branchOk(r.branchId)) continue
    const status = r.status === 'cancelled' ? 'cancelled' : 'completed'
    rows.push({ kind: 'return', id: r.id, code: r.code, at: r.completedAt, amount: -r.debtAmount, status, created: r.completedAt })
  }
  // Điều chỉnh xếp theo LÚC LẬP (delta tính theo nợ tại lúc lập) — lùi ngày không làm số dư dòng DCN lệch
  // "Nợ sau điều chỉnh" (M3). Cột Thời gian vẫn hiện ngày điều chỉnh người dùng chọn.
  const sortAt = (r: Row) => (r.kind === 'adjustment' ? r.created : (r.sortAt ?? r.at))
  rows.sort((a, b) => sortAt(a).localeCompare(sortAt(b)) || a.created.localeCompare(b.created) || a.code.localeCompare(b.code))
  let balance = 0
  const out: SupplierLedgerRow[] = rows.map(({ created: _created, sortAt: _sortAt, ...r }) => {
    if (r.status === 'completed') balance += r.amount
    return { ...r, balanceAfter: balance }
  })
  return out.reverse()
}

/** Phiếu nhập còn nợ của NCC (đã xác nhận, chi nhánh xem được), cũ trước — để phân bổ thanh toán. */
export function openReceipts(supplierId: string, branchOk: BranchOk): OpenReceipt[] {
  return store.goodsReceipts
    .filter((r) => r.supplierId === supplierId && r.status === 'confirmed' && branchOk(r.branchId))
    .map((r) => {
      const paidAmount = receiptPaid(r.id)
      return {
        id: r.id,
        code: r.code,
        receiptDate: r.receiptDate,
        branchName: store.branches.find((b) => b.id === r.branchId)?.name ?? r.branchId,
        totalAmount: r.totalAmount,
        paidAmount,
        remaining: Math.max(0, r.totalAmount - paidAmount),
        at: r.confirmedAt ?? r.receiptDate,
      }
    })
    .filter((r) => r.remaining > 0)
    .sort((a, b) => a.at.localeCompare(b.at) || a.code.localeCompare(b.code))
    .map(({ at: _at, ...rest }) => rest)
}

/** Mã chứng từ kiểu PREFIX + YYYYMMDD (ngày local) + -NNN, đếm trong cùng ngày. */
export function nextDocCode(prefix: string, iso: string, existing: string[]): string {
  const head = `${prefix}${localDay(iso).replaceAll('-', '')}-`
  const max = existing.filter((c) => c.startsWith(head)).reduce((m, c) => Math.max(m, Number(c.slice(head.length)) || 0), 0)
  return `${head}${String(max + 1).padStart(3, '0')}`
}

let paymentSeq = 5000
export const nextPaymentId = () => `sp-${++paymentSeq}`

/**
 * Xác nhận phiếu nhập có "Tiền trả NCC": sinh TTPN tiền mặt, phân bổ trọn vào chính phiếu.
 * Chặn ở tổng phiếu; 0 → không sinh.
 */
export function createReceiptPayment(receipt: GoodsReceipt, userId: string): SupplierPayment | null {
  const amount = Math.min(receipt.payNow ?? 0, receipt.totalAmount)
  if (amount <= 0) return null
  const now = new Date().toISOString()
  const payment: SupplierPayment = {
    id: nextPaymentId(),
    code: nextDocCode('TTPN', now, store.supplierPayments.map((p) => p.code)),
    supplierId: receipt.supplierId,
    branchId: receipt.branchId,
    paidAt: now,
    method: receipt.payMethod ?? 'cash',
    amount,
    allocations: [{ receiptId: receipt.id, amount }],
    note: `Trả khi nhập hàng ${receipt.code}`,
    source: 'receipt',
    receiptId: receipt.id,
    status: 'completed',
    createdBy: userId,
    createdAt: now,
  }
  store.supplierPayments.push(payment)
  return payment
}
