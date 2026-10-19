import { http, HttpResponse } from 'msw'
import { can, canAccessAllBranches, canAccessBranch } from '@/lib/authz'
import { openReceipts, supplierDebt, supplierLedger } from '@/mocks/domain/supplier-debt'
import { apiError } from '@/mocks/lib/crud-handlers'
import { paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const intOr = (v: string | null, fallback: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

/** Sổ nợ + phiếu còn nợ của một NCC (phạm vi chi nhánh user xem được). */
export const supplierDebtReadHandlers = [
  http.get('/api/suppliers/:id/debt-ledger', ({ request, params }) => {
    const a = requireAuth(request)
    if (a instanceof Response) return a
    if (!can(a.session, 'supplier-debt:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem công nợ nhà cung cấp')
    if (!store.suppliers.some((s) => s.id === params.id)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhà cung cấp')
    const url = new URL(request.url)
    // Lọc loại giao dịch SAU khi cộng dồn → số dư từng dòng vẫn đúng như sổ đầy đủ.
    const kind = url.searchParams.get('kind')
    const rows = supplierLedger(String(params.id), (b) => canAccessBranch(a.session, b), canAccessAllBranches(a.session))
      .filter((r) => !kind || r.kind === kind)
    return HttpResponse.json(paginate(rows, intOr(url.searchParams.get('page'), 1), intOr(url.searchParams.get('pageSize'), 10)))
  }),

  http.get('/api/suppliers/:id/open-receipts', ({ request, params }) => {
    const a = requireAuth(request)
    if (a instanceof Response) return a
    if (!can(a.session, 'supplier-debt:write')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền thanh toán nhà cung cấp')
    if (!store.suppliers.some((s) => s.id === params.id)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhà cung cấp')
    const id = String(params.id)
    const branchOk = (b: string) => canAccessBranch(a.session, b)
    const items = openReceipts(id, branchOk)
    // Trả tối đa = min(Σ còn nợ phiếu, nợ trong phạm vi, nợ toàn chuỗi) — cùng quy tắc POST /supplier-payments.
    const payCap = Math.max(0, Math.min(
      items.reduce((s, r) => s + r.remaining, 0),
      supplierDebt(id, branchOk, canAccessAllBranches(a.session)),
      supplierDebt(id, () => true, true)
    ))
    return HttpResponse.json({ items, payCap })
  }),
]
