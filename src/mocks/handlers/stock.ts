import { http, HttpResponse } from 'msw'
import type { InTransitRow, StockRow } from '@/api/contract'
import { canAccessBranch } from '@/lib/authz'
import { daysUntilExpiry, expiryStatus } from '@/lib/expiry'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/**
 * Join stockLevels với lots, drugs, units cho một chi nhánh.
 * Bỏ dòng tồn <= 0, sắp theo hạn dùng TĂNG dần (lô cận hạn lên đầu).
 * Chỉ ĐỌC stockLevels — mọi thay đổi tồn đi qua recordMovement().
 */
function buildStockRows(branchId: string): StockRow[] {
  const rows: StockRow[] = []
  for (const level of store.stockLevels) {
    if (level.branchId !== branchId || level.qtyOnHand <= 0) continue
    const lot = store.lots.find((l) => l.id === level.lotId)
    const drug = store.drugs.find((d) => d.id === level.drugId)
    if (!lot || !drug) continue
    rows.push({
      branchId,
      lot,
      drugId: drug.id,
      drugCode: drug.code,
      drugName: drug.name,
      baseUnitName: store.units.find((u) => u.id === drug.baseUnitId)?.name ?? '',
      qtyOnHand: level.qtyOnHand,
    })
  }
  // So sánh chuỗi ISO 'YYYY-MM-DD' đúng thứ tự thời gian.
  return rows.sort((a, b) => a.lot.expDate.localeCompare(b.lot.expDate))
}

export const stockHandlers = [
  http.get('/api/stock', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const branchId = url.searchParams.get('branchId')
    if (!branchId) return apiError(400, 'VALIDATION_ERROR', 'Thiếu chi nhánh')
    // Ranh giới dữ liệu giữa các chi nhánh — không chỉ ẩn ở UI.
    if (!canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem tồn kho chi nhánh này')
    }

    const drugId = url.searchParams.get('drugId')
    const q = url.searchParams.get('q') ?? ''
    const status = url.searchParams.get('expiryStatus')

    const rows = buildStockRows(branchId).filter((r) => {
      if (drugId && r.drugId !== drugId) return false
      if (status && expiryStatus(r.lot.expDate) !== status) return false
      if (
        q &&
        !(
          matchesText(r.drugName, q) ||
          matchesText(r.drugCode, q) ||
          matchesText(r.lot.lotNumber, q)
        )
      ) {
        return false
      }
      return true
    })
    return HttpResponse.json(rows)
  }),

  http.get('/api/stock/expiring', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const branchId = url.searchParams.get('branchId')
    if (!branchId) return apiError(400, 'VALIDATION_ERROR', 'Thiếu chi nhánh')
    if (!canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem tồn kho chi nhánh này')
    }

    const days = Number(url.searchParams.get('days') ?? 90)
    if (!Number.isFinite(days)) {
      return apiError(400, 'VALIDATION_ERROR', 'Số ngày không hợp lệ')
    }

    // Gồm cả lô đã quá hạn (số ngày âm) — vẫn là hàng cần xử lý.
    const rows = buildStockRows(branchId).filter(
      (r) => daysUntilExpiry(r.lot.expDate) <= days
    )
    return HttpResponse.json(rows)
  }),

  /**
   * Hàng đang đi đường: đã trừ kho gửi, chưa cộng kho nhận nên không nằm trong
   * stockLevels của chi nhánh nào. Chỉ ĐỌC phiếu và dòng phiếu.
   */
  http.get('/api/stock/in-transit', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const branchId = new URL(request.url).searchParams.get('branchId')
    if (!branchId) return apiError(400, 'VALIDATION_ERROR', 'Thiếu chi nhánh')
    if (!canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem tồn kho chi nhánh này')
    }

    const rows: InTransitRow[] = []
    for (const t of store.stockTransfers) {
      if (t.status !== 'in_transit') continue
      if (t.fromBranchId !== branchId && t.toBranchId !== branchId) continue
      for (const line of store.stockTransferLines) {
        if (line.transferId !== t.id) continue
        const lot = store.lots.find((l) => l.id === line.lotId)
        const drug = store.drugs.find((d) => d.id === line.drugId)
        rows.push({
          transferId: t.id,
          transferCode: t.code,
          direction: t.toBranchId === branchId ? 'incoming' : 'outgoing',
          fromBranchId: t.fromBranchId,
          toBranchId: t.toBranchId,
          drugId: line.drugId,
          drugName: drug?.name ?? '',
          lotNumber: lot?.lotNumber ?? '',
          expDate: lot?.expDate ?? '',
          qtyInBase: line.qtyInBase,
        })
      }
    }
    return HttpResponse.json(rows)
  }),
]
