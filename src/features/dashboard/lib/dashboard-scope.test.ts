import { describe, expect, it } from 'vitest'
import type { InTransitRow } from '@/api/contract'
import { reportsDescription } from '@/features/reports/reports-scope'
import {
  buildBranchBreakdown,
  dashboardDescription,
  isChainScope,
  scopeBranchIds,
  scopeLabel,
} from './dashboard-scope'

const branches = [
  { id: 'b1', name: 'Chi nhánh 1' },
  { id: 'b2', name: 'Chi nhánh 2' },
  { id: 'b3', name: 'Chi nhánh 3' },
]
const CHAIN = { branchId: null, ready: true }
const ONE = { branchId: 'b2', ready: true }
const LOADING = { branchId: null, ready: false }

describe('phạm vi Tổng quan', () => {
  it('nhãn: Toàn chuỗi kèm số chi nhánh, chi nhánh theo tên; chưa sẵn sàng KHÔNG phải toàn chuỗi', () => {
    expect(scopeLabel(CHAIN, branches)).toBe('Toàn chuỗi (3 chi nhánh)')
    expect(scopeLabel(ONE, branches)).toBe('Chi nhánh 2')
    expect(scopeLabel(LOADING, branches)).not.toMatch(/Toàn chuỗi/)
    expect(isChainScope(LOADING)).toBe(false)
    expect(isChainScope(CHAIN)).toBe(true)
  })

  it('branchIds gửi /reports: chi nhánh → [id]; Toàn chuỗi → không gửi', () => {
    expect(scopeBranchIds(ONE)).toEqual(['b2'])
    expect(scopeBranchIds(CHAIN)).toBeUndefined()
  })

  it('phụ đề Tổng quan / Báo cáo: Toàn chuỗi không ghi "chi nhánh đang chọn"', () => {
    expect(dashboardDescription(CHAIN)).toMatch(/toàn chuỗi/i)
    expect(dashboardDescription(CHAIN)).not.toMatch(/chi nhánh đang chọn/)
    expect(dashboardDescription(ONE)).toMatch(/chi nhánh đang chọn/)
    expect(reportsDescription(CHAIN)).toMatch(/^Toàn chuỗi/)
    expect(reportsDescription(ONE)).toMatch(/chi nhánh đang chọn/)
  })
})

describe('buildBranchBreakdown', () => {
  const transit = (toBranchId: string, qty: number): InTransitRow => ({
    transferId: 't',
    transferCode: 'DC1',
    direction: 'incoming',
    fromBranchId: 'b1',
    toBranchId,
    drugId: 'd',
    drugName: 'Thuốc',
    lotNumber: 'L1',
    expDate: '2027-01-01',
    qtyInBase: qty,
  })

  it('mỗi chi nhánh một dòng, ghép cận hạn / đi đường / doanh thu / tồn; thiếu số = 0', () => {
    const rows = buildBranchBreakdown({
      branches,
      expiry: [{ branchId: 'b1', branchName: 'Chi nhánh 1', expired: 2, critical: 5 }],
      inTransit: [transit('b2', 10), transit('b2', 5), transit('b3', 1)],
      sales: { byBranch: [{ branchId: 'b1', branchName: 'Chi nhánh 1', revenue: 100_000, orderCount: 3 }] },
      inventory: { byBranch: [{ branchId: 'b3', branchName: 'Chi nhánh 3', lotCount: 4, estimatedValue: 50_000 }] },
    })
    expect(rows).toEqual([
      { branchId: 'b1', branchName: 'Chi nhánh 1', expired: 2, critical: 5, incomingQty: 0, revenue: 100_000, orderCount: 3, stockValue: 0 },
      { branchId: 'b2', branchName: 'Chi nhánh 2', expired: 0, critical: 0, incomingQty: 15, revenue: 0, orderCount: 0, stockValue: 0 },
      { branchId: 'b3', branchName: 'Chi nhánh 3', expired: 0, critical: 0, incomingQty: 1, revenue: 0, orderCount: 0, stockValue: 50_000 },
    ])
  })

  it('không tải báo cáo (không có report:read) → doanh thu/tồn là undefined, không phải 0', () => {
    const [row] = buildBranchBreakdown({ branches: branches.slice(0, 1), expiry: [], inTransit: [] })
    expect(row.revenue).toBeUndefined()
    expect(row.orderCount).toBeUndefined()
    expect(row.stockValue).toBeUndefined()
  })

  it('chi nhánh đã ngừng còn số liệu → thêm dòng "(ngừng)" để tổng bảng khớp tổng thẻ', () => {
    const rows = buildBranchBreakdown({
      branches: branches.slice(0, 1),
      allBranches: [...branches, { id: 'b9', name: 'Kho cũ' }],
      expiry: [
        { branchId: 'b1', branchName: 'Chi nhánh 1', expired: 3, critical: 0 },
        { branchId: 'b2', branchName: 'Chi nhánh 2', expired: 4, critical: 1 },
      ],
      inTransit: [transit('b9', 6)],
      sales: { byBranch: [{ branchId: 'b3', branchName: 'Chi nhánh 3', revenue: 1_000, orderCount: 1 }] },
    })
    expect(rows.map((r) => r.branchName)).toEqual([
      'Chi nhánh 1',
      'Chi nhánh 2 (ngừng)',
      'Kho cũ (ngừng)',
      'Chi nhánh 3 (ngừng)',
    ])
    expect(rows.reduce((s, r) => s + r.expired, 0)).toBe(7)
    expect(rows.find((r) => r.branchId === 'b9')?.incomingQty).toBe(6)
    expect(rows.find((r) => r.branchId === 'b3')?.revenue).toBe(1_000)
  })
})
