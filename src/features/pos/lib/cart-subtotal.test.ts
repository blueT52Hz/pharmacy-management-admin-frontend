import { describe, expect, it } from 'vitest'
import type { DrugWithUnits } from '@/api/contract'
import type { CartLine } from '@/stores/cart-store'
import { computeCartSubtotal, linePrice } from './cart-subtotal'

const drug = (id: string, sellPrice: number) =>
  ({
    id,
    conversions: [{ id: `c-${id}`, unitId: 'u1', sellPrice, allowLooseSale: true }],
  }) as unknown as DrugWithUnits
const drugById = new Map([
  ['d1', drug('d1', 1500)],
  ['d2', drug('d2', 2000)],
])
const line = (drugId: string, over: Partial<CartLine> = {}): CartLine => ({ drugId, unitId: 'u1', qty: 2, ...over })

describe('giá giỏ = giá chung của đơn vị', () => {
  it('dòng không sửa giá lấy giá chung', () => {
    expect(linePrice(drugById.get('d1'), line('d1'))).toEqual({ listPrice: 1500, price: 1500 })
  })

  it('giá sửa tay thay giá chung, giá niêm yết vẫn là giá chung', () => {
    expect(linePrice(drugById.get('d1'), line('d1', { salePrice: 1000 }))).toEqual({ listPrice: 1500, price: 1000 })
  })

  it('đơn vị không có trong danh mục tính 0', () => {
    expect(linePrice(drugById.get('d1'), line('d1', { unitId: 'x' })).price).toBe(0)
    expect(linePrice(undefined, line('d1')).price).toBe(0)
  })

  it('tổng giỏ = tổng SL x giá từng dòng', () => {
    expect(computeCartSubtotal([line('d1'), line('d2', { salePrice: 1800 })], drugById)).toBe(2 * 1500 + 2 * 1800)
  })
})
