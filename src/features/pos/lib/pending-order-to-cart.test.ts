import { describe, expect, it } from 'vitest'
import type { SalesOrderDetail } from '@/api/contract'
import { pendingOrderToCart } from './pending-order-to-cart'

const order = {
  id: 'o1', code: 'HD000123', branchId: 'b1', status: 'draft', soldAt: '2026-11-20T09:00:00Z',
  subtotal: 30000, discount: 0, total: 30000, paymentMethod: 'cash', createdBy: 'u1',
  note: 'Khách quay lại', priceBookId: 'pb1', prescriptionCode: 'RX1', prescriberName: 'BS An',
  lines: [
    { id: 'l1', orderId: 'o1', drugId: 'd1', unitId: 'u-hop', qty: 2, qtyInBase: 20, unitPrice: 10000, lineAmount: 20000, allocations: [] },
    { id: 'l2', orderId: 'o1', drugId: 'd2', unitId: 'u-vi', qty: 1, qtyInBase: 10, unitPrice: 10000, lineAmount: 10000, allocations: [] },
  ],
} as unknown as SalesOrderDetail

describe('pendingOrderToCart (Mở đơn chờ vào giỏ)', () => {
  it('nạp dòng (không có nguồn giá), ghi chú, đơn thuốc; giữ đơn PENDING trên tab', () => {
    const { cart } = pendingOrderToCart(order, 'c1')
    expect(cart.lines).toEqual([
      { drugId: 'd1', unitId: 'u-hop', qty: 2, forWhom: undefined },
      { drugId: 'd2', unitId: 'u-vi', qty: 1, forWhom: undefined },
    ])
    expect(cart.customerId).toBe('c1')
    expect(cart.note).toBe('Khách quay lại')
    expect(cart.prescription).toEqual({ code: 'RX1', doctorName: 'BS An' })
    expect(cart.bePending).toMatchObject({ id: 'o1', code: 'HD000123', snap: { branchId: 'b1', customerId: 'c1' } })
    expect(cart.bePending!.snap).not.toHaveProperty('priceBookId')
  })

  it('snap.lines khác giỏ → lần thanh toán đầu luôn thay dòng đơn cũ', () => {
    const { cart } = pendingOrderToCart(order, undefined)
    expect(cart.bePending!.snap.lines).not.toBe(cart.lines)
    expect(cart.customerId).toBeUndefined()
  })

  it('đơn không bán theo đơn thuốc → không bật ô đơn thuốc', () => {
    const { cart } = pendingOrderToCart({ ...order, prescriptionCode: undefined, prescriberName: undefined }, undefined)
    expect(cart.prescription).toBeUndefined()
  })
})
