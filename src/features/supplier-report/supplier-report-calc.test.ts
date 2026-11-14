import { describe, expect, it } from 'vitest'
import { supplierReportSchema } from '@/api/contract'
import { debtHidden, netPurchase, sortSuppliers, supplierRangeIssue } from './supplier-report-calc'

const row = (code: string, purchase: number, closing: number | null) => ({
  supplierId: code, supplierCode: code, supplierName: 'NCC ' + code, receiptCount: 1, purchaseAmount: purchase,
  returnCount: 0, returnAmount: 0, paidAmount: closing === null ? null : 0, adjustmentAmount: closing === null ? null : 0,
  openingDebt: closing === null ? null : 0, closingDebt: closing,
})

describe('báo cáo nhà cung cấp', () => {
  it('khoảng ngày tối đa 366 ngày', () => {
    expect(supplierRangeIssue('2025-11-10', '2026-11-11', '2026-11-11')).toMatch(/366/) // 367 ngày
    expect(supplierRangeIssue('2025-11-11', '2026-11-11', '2026-11-11')).toBeNull() // đúng 366 ngày
    expect(supplierRangeIssue('2026-11-01', '2026-11-12', '2026-11-11')).toMatch(/sau hôm nay/)
  })

  it('nhận công nợ null khi thiếu quyền; nhận ra bị ẩn', () => {
    const hiddenReport = supplierReportSchema.parse({
      totals: { purchaseAmount: 5, returnAmount: 1, paidAmount: null, adjustmentAmount: null, openingDebt: null, closingDebt: null },
      bySupplier: [row('A', 5, null)], topProducts: [],
    })
    expect(debtHidden(hiddenReport)).toBe(true)
    expect(netPurchase(hiddenReport.totals)).toBe(4)
  })

  it('sắp giảm dần, null xuống cuối, hoà theo mã', () => {
    const rows = [row('C', 10, null), row('A', 10, 7), row('B', 30, 3)]
    expect(sortSuppliers(rows, 'purchaseAmount').map((r) => r.supplierCode)).toEqual(['B', 'A', 'C'])
    expect(sortSuppliers(rows, 'closingDebt').map((r) => r.supplierCode)).toEqual(['A', 'B', 'C'])
  })
})
