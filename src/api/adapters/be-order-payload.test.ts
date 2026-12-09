import { describe, expect, it } from 'vitest'
import { toBeOrderCreate, toBeOrderReplace } from './be-order-payload'

const ctx = { resolveProductUnitId: (drugId: string, unitId: string) => `${drugId}:${unitId}` }
const line = (drugId: string, unitId: string, qty: number) => ({ drugId, unitId, qty })

describe('toBeOrderReplace', () => {
  it('gộp dòng trùng đơn vị và chỉ gửi trường BE nhận khi thay dòng (không gửi giảm giá — BE 400)', () => {
    const body = toBeOrderReplace(
      {
        lines: [line('d1', 'u1', 2), line('d1', 'u1', 3), line('d2', 'u2', 1)],
        prescription: { code: ' RX01 ', doctorName: ' BS An ' },
      },
      ctx
    )
    expect(body).toEqual({
      items: [
        { productUnitId: 'd1:u1', quantity: 5 },
        { productUnitId: 'd2:u2', quantity: 1 },
      ],
      prescription: { code: 'RX01', prescriberName: 'BS An' },
    })
  })

  it('không gửi priceBookId ở dòng nào (hệ thống chỉ có giá chung)', () => {
    const body = toBeOrderReplace({ lines: [line('d1', 'u1', 1), line('d2', 'u2', 2)] }, ctx)
    expect(JSON.stringify(body)).not.toContain('priceBook')
  })

  it('báo lỗi khi thiếu đơn vị BE', () => {
    expect(toBeOrderReplace({ lines: [line('d1', 'u1', 1)] }, ctx)).toEqual({
      items: [{ productUnitId: 'd1:u1', quantity: 1 }],
    })
    expect(() =>
      toBeOrderReplace({ lines: [line('d1', 'u1', 1)] }, { resolveProductUnitId: () => undefined })
    ).toThrow(/đơn vị tính/)
  })
})

describe('phiếu duyệt tương tác', () => {
  it('chỉ gửi phiếu duyệt có chữ ký, không gửi nội dung ghi đè client tự khai', () => {
    const body = toBeOrderReplace(
      {
        lines: [line('d1', 'u1', 1)],
        interactionOverride: {
          reason: 'Bác sĩ chuyên khoa đã chỉ định phối hợp',
          warningIds: ['ddi:A:B'],
          warningSummaries: ['A + B'],
          approvalTokens: ['signed-token'],
        },
      },
      ctx
    )
    expect(body).toEqual({ items: [{ productUnitId: 'd1:u1', quantity: 1 }], interactionApprovalTokens: ['signed-token'] })
  })

  it('ghi đè kiểu mock (không có phiếu) → không gửi gì', () => {
    const body = toBeOrderReplace(
      {
        lines: [line('d1', 'u1', 1)],
        interactionOverride: { reason: 'x'.repeat(20), warningIds: ['w1'], warningSummaries: ['A + B'] },
      },
      ctx
    )
    expect(body).not.toHaveProperty('interactionApprovalTokens')
    expect(body).not.toHaveProperty('interactionOverride')
  })
})

describe('toBeOrderCreate', () => {
  it('không gửi discountAmount kể cả khi giỏ còn giảm giá (BE bỏ giảm giá tự do — gửi là 400)', () => {
    const body = toBeOrderCreate(
      { branchId: 'b1', lines: [line('d1', 'u1', 1)], paymentMethod: 'cash', discount: 5000 },
      ctx
    )
    expect(body).not.toHaveProperty('discountAmount')
  })

  it('vẫn gửi chi nhánh, khách, ghi chú cùng phần dòng, không gửi priceBookId', () => {
    const body = toBeOrderCreate(
      {
        branchId: 'b1',
        lines: [line('d1', 'u1', 2)],
        paymentMethod: 'cash',
        discount: 0,
        customerPhone: '+84 912 345 678',
        customerName: ' Lan ',
        note: ' gấp ',
      },
      ctx
    )
    expect(body).toEqual({
      branchId: 'b1',
      items: [{ productUnitId: 'd1:u1', quantity: 2 }],
      customerPhone: '0912345678',
      customerName: 'Lan',
      note: 'gấp',
    })
    expect(JSON.stringify(body)).not.toContain('priceBook')
  })
})
