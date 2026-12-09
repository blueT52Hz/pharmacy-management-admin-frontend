import { beforeEach, describe, expect, it } from 'vitest'
import { useCartStore } from './cart-store'

const s = () => useCartStore.getState()

describe('cart-store: dòng giỏ (chỉ giá chung)', () => {
  beforeEach(() => s().clear())

  it('dòng không còn trường nguồn giá / bảng giá', () => {
    s().addLine({ drugId: 'd1', unitId: 'u1', qty: 1 })
    expect(s().lines[0]).toEqual({ drugId: 'd1', unitId: 'u1', qty: 1 })
    expect('priceBookId' in s()).toBe(false)
  })

  it('bấm lại cùng (thuốc, đơn vị) khi giá chưa sửa thì cộng dồn số lượng', () => {
    s().addLine({ drugId: 'd1', unitId: 'u1', qty: 1 })
    s().addLine({ drugId: 'd1', unitId: 'u1', qty: 2 })
    expect(s().lines).toHaveLength(1)
    expect(s().lines[0].qty).toBe(3)
  })

  it('khác đơn vị thì tách dòng; separate (nút ＋) luôn thêm dòng con', () => {
    s().addLine({ drugId: 'd1', unitId: 'u1', qty: 1 })
    s().addLine({ drugId: 'd1', unitId: 'u2', qty: 1 })
    s().addLine({ drugId: 'd1', unitId: 'u1', qty: 1 }, { separate: true })
    expect(s().lines.map((l) => l.unitId)).toEqual(['u1', 'u2', 'u1'])
  })

  it('dòng đã sửa giá tay không bị cộng dồn', () => {
    s().addLine({ drugId: 'd1', unitId: 'u1', qty: 1 })
    s().updateLine(0, { salePrice: 900 })
    s().addLine({ drugId: 'd1', unitId: 'u1', qty: 1 })
    expect(s().lines).toHaveLength(2)
  })
})
