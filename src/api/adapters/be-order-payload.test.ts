import { describe, expect, it } from 'vitest'
import { toBeOrderCreate, toBeOrderReplace } from './be-order-payload'

const ctx = { resolveProductUnitId: (drugId: string, unitId: string) => `${drugId}:${unitId}` }
const line = (drugId: string, unitId: string, qty: number) => ({ drugId, unitId, qty })

describe('toBeOrderReplace', () => {
  it('gộp dòng trùng đơn vị và chỉ gửi trường BE nhận khi thay dòng', () => {
    const body = toBeOrderReplace(
      {
        lines: [line('d1', 'u1', 2), line('d1', 'u1', 3), line('d2', 'u2', 1)],
        discount: 1500.4,
        prescription: { code: ' RX01 ', doctorName: ' BS An ' },
      },
      ctx
    )
    expect(body).toEqual({
      items: [
        { productUnitId: 'd1:u1', quantity: 5 },
        { productUnitId: 'd2:u2', quantity: 1 },
      ],
      discountAmount: 1500,
      prescription: { code: 'RX01', prescriberName: 'BS An' },
    })
  })

  it('bỏ giảm giá bằng 0 và báo lỗi khi thiếu đơn vị BE', () => {
    expect(toBeOrderReplace({ lines: [line('d1', 'u1', 1)], discount: 0 }, ctx)).toEqual({
      items: [{ productUnitId: 'd1:u1', quantity: 1 }],
    })
    expect(() =>
      toBeOrderReplace({ lines: [line('d1', 'u1', 1)], discount: 0 }, { resolveProductUnitId: () => undefined })
    ).toThrow(/đơn vị tính/)
  })
})

describe('toBeOrderCreate', () => {
  it('vẫn gửi chi nhánh, khách, ghi chú, bảng giá cùng phần dòng', () => {
    const body = toBeOrderCreate(
      {
        branchId: 'b1',
        lines: [line('d1', 'u1', 2)],
        paymentMethod: 'cash',
        discount: 0,
        customerPhone: '+84 912 345 678',
        customerName: ' Lan ',
        note: ' gấp ',
        priceBookId: 'pb1',
      },
      ctx
    )
    expect(body).toEqual({
      branchId: 'b1',
      items: [{ productUnitId: 'd1:u1', quantity: 2 }],
      customerPhone: '0912345678',
      customerName: 'Lan',
      note: 'gấp',
      priceBookId: 'pb1',
    })
  })
})
