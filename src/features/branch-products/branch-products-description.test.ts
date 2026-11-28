import { describe, expect, it } from 'vitest'
import { branchProductsDescription } from './branch-products-description'

describe('branchProductsDescription', () => {
  it('Toàn chuỗi → nói rõ toàn chuỗi, không ghi "chi nhánh đang chọn"', () => {
    const text = branchProductsDescription({ branchId: null, ready: true })
    expect(text).toMatch(/Toàn chuỗi/)
    expect(text).not.toMatch(/chi nhánh đang chọn/)
  })

  it('một chi nhánh (hoặc chưa chọn xong) → theo chi nhánh đang chọn', () => {
    expect(branchProductsDescription({ branchId: 'b1', ready: true })).toMatch(/chi nhánh đang chọn/)
    expect(branchProductsDescription({ branchId: null, ready: false })).toMatch(/chi nhánh đang chọn/)
  })
})
