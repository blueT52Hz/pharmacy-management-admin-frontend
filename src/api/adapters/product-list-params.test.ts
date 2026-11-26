import { describe, expect, it } from 'vitest'
import { BE_PAGE_LIMIT, toBeBranchProductParams, toBeCatalogParams } from './product-list-params'

describe('toBeCatalogParams (GET /product)', () => {
  it('map enum FE → BE, mảng nối dấu phẩy, boolean thành chuỗi', () => {
    const p = toBeCatalogParams({
      page: 2, pageSize: 15, q: ' para ', searchField: 'generic',
      statuses: ['active', 'inactive'], types: ['drug', 'goods'], dosageForms: ['vien-nen', 'vien-sui', 'xit'],
      categoryIds: ['c1', 'c2'], locationIds: ['none', 'l1'], createdFrom: '2026-11-01', createdTo: '2026-11-30',
      qLot: ' L01 ', qNote: '  ', isPrescriptionOnly: false, trackLots: true, sortBy: 'price', sortDir: 'desc',
    })
    expect(p).toMatchObject({
      page: 2, limit: 15, q: 'para', searchField: 'generic',
      statuses: 'ACTIVE,INACTIVE', types: 'DRUG,GOODS', dosageForms: 'TABLET,EFFERVESCENT,SPRAY',
      categoryIds: 'c1,c2', locationIds: 'none,l1', createdFrom: '2026-11-01', createdTo: '2026-11-30',
      qLot: 'L01', isPrescriptionOnly: 'false', trackLots: 'true', sortBy: 'price', sortDir: 'desc',
    })
    expect(p.qNote).toBeUndefined()
  })

  it('bỏ tham số kho; khoá sắp xếp kho không gửi; luôn có sortDir (chọn đường SQL mới)', () => {
    const p = toBeCatalogParams({
      supplierIds: ['s1'], stockFilter: 'in_stock', branchId: 'b1', sortBy: 'qtyOnHand', sortDir: 'desc',
    })
    expect(p.supplierIds).toBeUndefined()
    expect(p.stockFilter).toBeUndefined()
    expect(p.branchId).toBeUndefined()
    expect(p.sortBy).toBeUndefined()
    expect(p.sortDir).toBe('asc')
  })

  it('limit không vượt trần BE; searchField chỉ gửi khi có q', () => {
    expect(toBeCatalogParams({ pageSize: 500 }).limit).toBe(BE_PAGE_LIMIT)
    expect(toBeCatalogParams({ searchField: 'registration' }).searchField).toBeUndefined()
  })
})

describe('toBeBranchProductParams (GET /stock/branch-products)', () => {
  it('chi nhánh + NCC + tồn tuỳ chỉnh + sắp theo tồn', () => {
    const p = toBeBranchProductParams({
      page: 1, pageSize: 20, supplierIds: ['s1', 's2'], stockFilter: 'custom', stockOp: 'gte', stockValue: 10,
      sortBy: 'qtyOnHand', sortDir: 'desc',
    }, 'b1')
    expect(p).toMatchObject({
      branchId: 'b1', supplierIds: 's1,s2', stockFilter: 'custom', stockOp: 'gte', stockValue: 10,
      sortBy: 'qtyOnHand', sortDir: 'desc', limit: 20,
    })
  })

  it('toàn chuỗi (null) → không gửi branchId', () => {
    expect(toBeBranchProductParams({}, null).branchId).toBeUndefined()
  })

  it("stockFilter: 'all' không gửi; tên FE trùng BE; custom chưa nhập số = chưa lọc", () => {
    expect(toBeBranchProductParams({ stockFilter: 'all' }, 'b1').stockFilter).toBeUndefined()
    for (const f of ['in_stock', 'out_of_stock', 'below_min', 'above_max'] as const) {
      expect(toBeBranchProductParams({ stockFilter: f }, 'b1').stockFilter).toBe(f)
    }
    const p = toBeBranchProductParams({ stockFilter: 'custom', stockOp: 'lt' }, 'b1')
    expect(p.stockFilter).toBeUndefined()
    expect(p.stockOp).toBeUndefined()
    expect(toBeBranchProductParams({ stockFilter: 'custom', stockValue: 0 }, 'b1')).toMatchObject({ stockOp: 'lt', stockValue: 0 })
  })
})

describe('khoá sắp xếp chỉ của màn chi nhánh (Giá nhập cuối, Dự kiến hết)', () => {
  it('gửi sang /stock/branch-products, Danh mục bỏ qua', () => {
    for (const k of ['lastPurchaseCost', 'stockoutDate'] as const) {
      expect(toBeBranchProductParams({ sortBy: k, sortDir: 'desc' }, 'b1')).toMatchObject({ sortBy: k, sortDir: 'desc' })
      expect(toBeCatalogParams({ sortBy: k, sortDir: 'desc' }).sortBy).toBeUndefined()
    }
  })
})
