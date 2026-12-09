import { resetStore, store } from '@/mocks/store'
import { beforeEach, describe, expect, it } from 'vitest'
import { computeSalesLine } from './sales-order'

const conv = () =>
  store.drugUnitConversions.find((c) => c.allowLooseSale && c.sellPrice > 0)!

describe('mock: tính dòng bán theo giá chung', () => {
  beforeEach(() => resetStore())

  it('đơn giá = giá chung của đơn vị', () => {
    const c = conv()
    const r = computeSalesLine({ drugId: c.drugId, unitId: c.unitId, qty: 2 })
    expect(r).toMatchObject({
      unitPrice: c.sellPrice,
      lineAmount: 2 * c.sellPrice,
    })
    expect('listPrice' in r).toBe(false)
  })

  it('giá sửa tay được giữ, listPrice là giá chung', () => {
    const c = conv()
    const r = computeSalesLine({
      drugId: c.drugId,
      unitId: c.unitId,
      qty: 1,
      salePrice: 1,
    })
    expect(r).toMatchObject({ unitPrice: 1, listPrice: c.sellPrice })
  })

  it('đơn vị không thuộc thuốc → lỗi', () => {
    const c = conv()
    expect(
      computeSalesLine({ drugId: c.drugId, unitId: 'khong-co', qty: 1 })
    ).toHaveProperty('error')
  })
})
