import { describe, expect, it } from 'vitest'
import { endOfDayReportSchema } from '@/api/contract'
import { isEmptyDay, methodRows, shiftDate, sumRows } from './end-of-day-calc'

// Ví dụ JSON trong tài liệu BE (docs/ends/2026-11-11-bao-cao-cuoi-ngay-nhan-vien-ncc.md).
const sample = endOfDayReportSchema.parse({
  date: '2026-11-10',
  sales: { orderCount: 2, grossAmount: 3000000, refundAmount: 200000, netAmount: 2800000, cancelledCount: 1 },
  byMethod: [
    { method: 'CASH', received: 2000000, refunded: 200000, net: 1800000 },
    { method: 'BANK_TRANSFER', received: 1000000, refunded: 0, net: 1000000 },
    { method: 'CARD', received: 0, refunded: 0, net: 0 },
  ],
  supplier: {
    receiptCount: 3, receiptAmount: 16000000, paymentCount: 3, paymentAmount: 2300000,
    paymentByMethod: [{ method: 'CASH', amount: 300000 }, { method: 'BANK_TRANSFER', amount: 2000000 }],
  },
  topProducts: [{ productId: 'p1', productName: 'Paracetamol', qtyBase: 2, amount: 2000000 }],
  byStaff: [{ staffId: 's1', staffName: 'Lan', orderCount: 1, netAmount: 1800000 }],
})

describe('báo cáo cuối ngày', () => {
  it('gộp thu/hoàn với chi NCC theo hình thức, còn lại = thu − hoàn − chi', () => {
    const rows = methodRows(sample)
    expect(rows.map((r) => r.label)).toEqual(['Tiền mặt', 'Chuyển khoản', 'Thẻ'])
    expect(rows[0]).toMatchObject({ received: 2000000, refunded: 200000, supplierPaid: 300000, remain: 1500000 })
    // Chuyển khoản: chi NCC lớn hơn thu → âm.
    expect(rows[1].remain).toBe(-1000000)
    expect(sumRows(rows)).toEqual({ received: 3000000, refunded: 200000, supplierPaid: 2300000, remain: 500000 })
  })

  it('hình thức chỉ có ở chi NCC hoặc hình thức lạ vẫn hiện, xếp sau', () => {
    const r = { ...sample, byMethod: [], supplier: { ...sample.supplier, paymentByMethod: [{ method: 'EWALLET', amount: 5 }, { method: 'CASH', amount: 1 }] } }
    expect(methodRows(r).map((x) => [x.method, x.remain])).toEqual([['CASH', -1], ['EWALLET', -5]])
  })

  it('ngày trống / có giao dịch', () => {
    expect(isEmptyDay(sample)).toBe(false)
    const empty = { ...sample, sales: { orderCount: 0, grossAmount: 0, refundAmount: 0, netAmount: 0, cancelledCount: 0 }, supplier: { ...sample.supplier, receiptCount: 0, paymentCount: 0 } }
    expect(isEmptyDay(empty)).toBe(true)
  })

  it('lùi/tiến ngày qua tháng, năm', () => {
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
  })
})
