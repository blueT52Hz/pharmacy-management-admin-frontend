import { describe, expect, it } from 'vitest'
import type { CreateGoodsReceiptInput } from '@/api/contract'
import { BE_NO_EXPIRY, DEFAULT_LOT_MFG, DEFAULT_LOT_NUMBER } from '@/lib/default-lot'
import { toBeReceiptCreate, toBeReceiptUpdate } from './be-goods-receipt-payload'

const ctx = { resolveProductUnitId: (drugId: string, unitId: string) => `${drugId}:${unitId}` }

type Line = CreateGoodsReceiptInput['lines'][number]
const lot = (over: Partial<Line> = {}): Line => ({
  drugId: 'd1',
  unitId: 'u1',
  qty: 2,
  unitCost: 1000,
  discount: 0,
  lotNumber: ' L1 ',
  mfgDate: '2026-01-15T00:00:00.000Z',
  expDate: '2028-01-15',
  ...over,
})
const input = (lines: Line[]): CreateGoodsReceiptInput => ({
  branchId: 'b1',
  supplierId: 's1',
  receiptDate: '2026-12-01',
  payNow: 0,
  payMethod: 'cash',
  discountType: 'vnd',
  discountValue: 0,
  expenses: [],
  lines,
})

describe('payload phiếu nhập → BE: số lô + NSX + HSD', () => {
  it('lô đủ ba trường gửi đúng (cắt về YYYY-MM-DD, trim số lô), cả tạo và sửa', () => {
    for (const body of [toBeReceiptCreate(input([lot()]), ctx), toBeReceiptUpdate(input([lot()]), ctx)]) {
      expect(body.items[0]).toMatchObject({
        batchNumber: 'L1',
        manufacturingDate: '2026-01-15',
        expiryDate: '2028-01-15',
      })
    }
  })

  it('hàng không theo lô gửi lô giả + NSX/HSD canh gác (BE bắt buộc cả ba)', () => {
    const body = toBeReceiptCreate(input([lot({ lotNumber: '', mfgDate: '', expDate: '' })]), ctx)
    expect(body.items[0]).toMatchObject({
      batchNumber: DEFAULT_LOT_NUMBER,
      manufacturingDate: DEFAULT_LOT_MFG,
      expiryDate: BE_NO_EXPIRY,
    })
  })

  it('có số lô mà thiếu NSX hoặc HSD → báo lỗi, không gửi payload thiếu', () => {
    expect(() => toBeReceiptCreate(input([lot({ mfgDate: '' })]), ctx)).toThrow(/thiếu ngày sản xuất/)
    expect(() => toBeReceiptCreate(input([lot({ expDate: '' })]), ctx)).toThrow(/thiếu hạn dùng/)
  })
})
