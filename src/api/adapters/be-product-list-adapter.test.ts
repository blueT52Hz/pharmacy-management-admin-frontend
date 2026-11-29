import { describe, expect, it } from 'vitest'
import { toBranchProductPage, toCatalogPage } from './be-product-list-adapter'

/** Dòng sản phẩm theo hình phản hồi thật của BE T4 (dữ liệu giả). */
const product = {
  id: 'p1', code: 'TH0001', barcode: null, name: 'Paracetamol 500mg', imageUrls: [],
  categoryId: 'c1', manufacturerId: 'm1', baseUnitId: 'u1', dosageForm: 'TABLET', packagingSpec: 'Hộp 10 vỉ',
  requiresPrescription: false, minStockLevel: 100, status: 'ACTIVE', type: 'DRUG', trackBatches: true,
  isControlled: false, maxStockLevel: null, shortName: null, weight: null, weightUnit: 'g', isFavourite: true,
  routeId: null, drugId: 'd1', createdAt: '2026-11-01T02:00:00.000Z', updatedAt: null, description: null, orderNote: null,
  category: { id: 'c1', code: null, name: 'Giảm đau' }, manufacturer: { id: 'm1', code: 'NSX0001', name: 'DHG' },
  baseUnit: { id: 'u1', code: 'VIEN', name: 'Viên' },
  drug: { id: 'd1', code: 'VD-1', name: 'Paracetamol', ingredients: 'Paracetamol', strength: '500mg',
    registrationNumber: 'VD-1', countryOfOrigin: 'Việt Nam', specialControlType: 0 },
  units: [{ id: 'pu1', conversionRate: 1, salePrice: 1000, barcode: null, isBaseUnit: true, allowLooseSale: true,
    nationalUnitCode: null, status: 'ACTIVE', unit: { id: 'u1', code: 'VIEN', name: 'Viên' } }],
  locations: [{ location: { id: 'l1', name: 'Kệ A1' } }],
}
const page = (hits: unknown[], extra: object = {}) => ({ hits, total: hits.length, page: 1, totalPages: 1, limit: 15, ...extra })
const branchRow = (over: object = {}) => ({
  ...product, qtyOnHand: 1200, sellable: 1150, avgCost: 650, lastPurchaseCost: 700, soldLast30Days: 900,
  stockoutDate: '2027-01-05', nearestExpiry: '2027-06-30', minStock: 200, maxStock: 5000, branches: null, ...over,
})

describe('toCatalogPage', () => {
  it('đổi trường BE → FE, không có số liệu kho', () => {
    const res = toCatalogPage(page([product]))
    expect(res.total).toBe(1)
    expect(res.summary).toBeUndefined()
    const d = res.items[0]
    expect(d).toMatchObject({
      code: 'TH0001', status: 'active', type: 'drug', dosageForm: 'vien-nen', manufacturer: 'DHG',
      genericName: 'Paracetamol', minStock: 100, isFavourite: true, locationIds: ['l1'], qtyOnHand: 0, stockoutDate: null,
    })
    expect(d.conversions[0]).toMatchObject({ unitId: 'u1', factor: 1, sellPrice: 1000 })
    expect(d.branchStock).toBeUndefined()
  })
})

describe('toBranchProductPage', () => {
  it('chế độ chi nhánh: số liệu kho; định mức chi nhánh nằm ở branchStock, minStock/maxStock giữ ngưỡng chung', () => {
    const res = toBranchProductPage(page([branchRow()], { branchId: 'b1', summary: { totalQtyOnHand: 1200 } }))
    expect(res.chain).toBe(false)
    expect(res.summary).toEqual({ qtyOnHand: 1200 })
    const d = res.items[0]
    expect(d).toMatchObject({ qtyOnHand: 1200, avgCost: 650, lastPurchaseCost: 700, stockoutDate: '2027-01-05' })
    // Ngưỡng chung (minStockLevel 100, không có tối đa) — form sửa/sao chép/chi tiết đọc trường này.
    expect(d.minStock).toBe(100)
    expect(d.maxStock).not.toBe(5000)
    expect(d.branchStock).toMatchObject({ sellable: 1150, minStock: 200, maxStock: 5000, branches: null, nearestExpiry: '2027-06-30' })
  })

  it('giá null (không được xem giá / chưa có) → 0 ở trường cũ, giữ null trong branchStock', () => {
    const d = toBranchProductPage(page([branchRow({ avgCost: null, lastPurchaseCost: null })], { branchId: 'b1' })).items[0]
    expect(d.avgCost).toBe(0)
    expect(d.branchStock?.avgCost).toBeNull()
    expect(d.branchStock?.lastPurchaseCost).toBeNull()
  })

  it('toàn chuỗi: branchId null, định mức dòng tổng null (giữ ngưỡng chung), có branches', () => {
    const branches = [
      { branchId: 'b1', branchCode: 'CN01', branchName: 'Chi nhánh 1', qtyOnHand: 1200, sellable: 1150, avgCost: 650,
        lastPurchaseCost: 700, soldLast30Days: 900, stockoutDate: '2027-01-05', nearestExpiry: '2027-06-30', minStock: 200, maxStock: 5000 },
      { branchId: 'b2', branchCode: 'CN02', branchName: 'Chi nhánh 2', qtyOnHand: 0, sellable: 0, avgCost: null,
        lastPurchaseCost: 720, soldLast30Days: 0, stockoutDate: null, nearestExpiry: null, minStock: 100, maxStock: null },
    ]
    const res = toBranchProductPage(page([branchRow({ qtyOnHand: 1200, minStock: null, maxStock: null, branches })], {
      branchId: null, summary: { totalQtyOnHand: 1200 },
    }))
    expect(res.chain).toBe(true)
    const d = res.items[0]
    expect(d.minStock).toBe(100)
    expect(d.branchStock?.minStock).toBeNull()
    expect(d.branchStock?.branches).toHaveLength(2)
    expect(d.branchStock?.branches?.[1]).toMatchObject({ branchCode: 'CN02', avgCost: null, maxStock: null })
  })
})
