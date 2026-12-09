import { beforeEach, describe, expect, it } from 'vitest'
import type { DrugWithUnits } from '@/api/contract'
import type { BePosProduct } from '@/api/adapters/be-pos-product-adapter'
import { useCartStore } from '@/stores/cart-store'
import { addBeRowToCart, addDrugToCart, displayPrice, toBeSearchRow, whyNotAddable } from './pos-add-drug'

const drug = (general = 1500) =>
  ({
    id: 'd1', baseUnitId: 'u1',
    conversions: [{ id: 'c1', unitId: 'u1', factor: 1, sellPrice: general, allowLooseSale: true }],
  }) as unknown as DrugWithUnits

const product = (sellable: number): BePosProduct =>
  ({
    id: 'd1', code: 'D1', name: 'Thuốc 1', requiresPrescription: false, isControlled: false, sellableBaseQuantity: sellable,
    units: [{ id: 'c1', unitName: 'Viên', conversionRate: 1, salePrice: 1500, sellableQuantity: sellable }],
  }) as unknown as BePosProduct

describe('hiển thị giá: chỉ giá chung', () => {
  it('displayPrice = giá chung của đơn vị mặc định, không nhãn / gạch / cảnh báo ngoài bảng', () => {
    expect(displayPrice(drug())).toBe(1500)
    expect(displayPrice(drug(2000))).toBe(2000)
  })
  it('whyNotAddable chỉ còn lý do đơn vị / tồn kho, không còn "Không có trong bảng giá"', () => {
    expect(whyNotAddable(drug(), 5)).toBeNull()
    expect(whyNotAddable(drug(), 0)).toMatch(/Hết hàng/)
    expect(whyNotAddable({ ...drug(), conversions: [] } as unknown as DrugWithUnits, 5)).toMatch(/đơn vị bán lẻ/)
  })
})

describe('thêm vào giỏ', () => {
  beforeEach(() => useCartStore.getState().clear())

  it('addDrugToCart thêm dòng không có nguồn giá; bấm lại thì +1', () => {
    expect(addDrugToCart(drug(), 5)).toBe(true)
    expect(addDrugToCart(drug(), 5)).toBe(true)
    expect(useCartStore.getState().lines).toEqual([{ drugId: 'd1', unitId: 'u1', qty: 2 }])
  })

  it('toBeSearchRow: giá chung + tồn, không còn warnOutOfBook / bookOptions', () => {
    const row = toBeSearchRow(product(5), drug())
    expect(row).toEqual({ drug: drug(), unitId: 'u1', stock: 5, price: 1500, reason: null })
    expect(addBeRowToCart(row)).toBe(true)
    expect(useCartStore.getState().lines).toEqual([{ drugId: 'd1', unitId: 'u1', qty: 1 }])
  })

  it('toBeSearchRow hết hàng → có lý do, không thêm', () => {
    const row = toBeSearchRow(product(0), drug())
    expect(row.reason).toMatch(/Hết hàng/)
    expect(addBeRowToCart(row)).toBe(false)
    expect(useCartStore.getState().lines).toHaveLength(0)
  })
})
