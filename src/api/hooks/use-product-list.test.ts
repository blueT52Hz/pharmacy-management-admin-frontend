import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Nguồn (BE/mock) truyền tường minh. `@/api/client` đã được test-setup (MSW handlers) nạp trước file test nên
// `vi.mock` không có tác dụng ở browser mode: giả lập bằng spyOn lên chính instance `api`.
import { api } from '@/api/client'
import { fetchAllProductPages, fetchProductListPage, withoutBranchParams } from './use-product-list'

const get = vi.spyOn(api, 'get')
const emptyBe = { hits: [], total: 0, page: 1, totalPages: 0, limit: 15 }
const emptyMock = { items: [], total: 0, page: 1, pageSize: 15, totalPages: 0 }

describe('fetchProductListPage — chọn nguồn theo domain', () => {
  beforeEach(() => {
    get.mockReset()
  })

  it('catalog nguồn BE → GET /product với tham số BE', async () => {
    get.mockResolvedValue({ data: emptyBe })
    await fetchProductListPage('catalog', { page: 1, pageSize: 15, statuses: ['active'], stockFilter: 'in_stock' }, 'b1', 'be')
    expect(get).toHaveBeenCalledWith('/product', { params: expect.objectContaining({ statuses: 'ACTIVE', limit: 15 }) })
    expect(get.mock.calls[0][1]?.params).not.toHaveProperty('stockFilter', 'in_stock')
  })

  it('branch nguồn BE → GET /stock/branch-products có branchId', async () => {
    get.mockResolvedValue({ data: { ...emptyBe, branchId: 'b1', summary: { totalQtyOnHand: 0 } } })
    const res = await fetchProductListPage('branch', { page: 1, pageSize: 15, stockFilter: 'below_min' }, 'b1', 'be')
    expect(get).toHaveBeenCalledWith('/stock/branch-products', {
      params: expect.objectContaining({ branchId: 'b1', stockFilter: 'below_min' }),
    })
    expect(res.chain).toBe(false)
  })

  it('branch nguồn mock → /drugs (có branchId)', async () => {
    get.mockResolvedValue({ data: { ...emptyMock, summary: { qtyOnHand: 0 } } })
    const res = await fetchProductListPage('branch', { page: 1, pageSize: 15 }, 'b1', 'mock')
    expect(get).toHaveBeenCalledWith('/drugs', { params: expect.objectContaining({ branchId: 'b1' }) })
    expect(res.summary).toEqual({ qtyOnHand: 0 })
  })

  it('catalog mock → /drugs không chi nhánh, không lọc kho, không dòng tổng', async () => {
    get.mockResolvedValue({ data: { ...emptyMock, summary: { qtyOnHand: 5 } } })
    const res = await fetchProductListPage('catalog', { page: 1, pageSize: 15, supplierIds: ['s1'], branchId: 'b1' }, null, 'mock')
    const params = get.mock.calls[0][1]?.params as Record<string, unknown>
    expect(params.branchId).toBeUndefined()
    expect(params.supplierIds).toBeUndefined()
    expect(res.summary).toBeUndefined()
  })
})

afterAll(() => get.mockRestore())

describe('withoutBranchParams', () => {
  it('bỏ sắp xếp theo tồn/giá vốn', () => {
    expect(withoutBranchParams({ sortBy: 'avgCost', sortDir: 'desc', q: 'a' })).toEqual({ q: 'a', sortBy: undefined, sortDir: undefined })
    expect(withoutBranchParams({ sortBy: 'name', sortDir: 'desc' })).toEqual({ sortBy: 'name', sortDir: 'desc' })
    for (const k of ['qtyOnHand', 'lastPurchaseCost', 'stockoutDate'] as const) {
      expect(withoutBranchParams({ sortBy: k, sortDir: 'asc' }).sortBy).toBeUndefined()
    }
  })
})

describe('fetchAllProductPages — xuất file gọi lặp trang', () => {
  beforeEach(() => {
    get.mockReset()
  })

  const hit = (i: number) => ({
    id: `p${i}`, code: `TH${i}`, name: `Hàng ${i}`, categoryId: 'c', baseUnitId: 'u', requiresPrescription: false,
    status: 'ACTIVE', type: 'GOODS', trackBatches: false, createdAt: '2026-11-01T00:00:00Z',
  })
  const pageOf = (page: number, size: number, total: number) => ({
    data: { hits: Array.from({ length: size }, (_, i) => hit((page - 1) * 100 + i)), total, page, totalPages: Math.ceil(total / 100), limit: 100 },
  })

  it('lặp trang 100 dòng tới hết, báo tiến độ', async () => {
    get.mockResolvedValueOnce(pageOf(1, 100, 150)).mockResolvedValueOnce(pageOf(2, 50, 150))
    const progress = vi.fn()
    const res = await fetchAllProductPages('catalog', {}, null, { onProgress: progress, source: 'be' })
    expect(get).toHaveBeenCalledTimes(2)
    expect(get.mock.calls[1][1]?.params).toMatchObject({ page: 2, limit: 100 })
    expect(res.items).toHaveLength(150)
    expect(res.truncated).toBe(false)
    expect(progress).toHaveBeenLastCalledWith(150, 150)
  })

  it('vượt trần → dừng sớm, truncated', async () => {
    get.mockResolvedValue(pageOf(1, 100, 1000))
    const res = await fetchAllProductPages('catalog', {}, null, { maxRows: 200, source: 'be' })
    expect(get).toHaveBeenCalledTimes(2)
    expect(res.items).toHaveLength(200)
    expect(res.truncated).toBe(true)
    expect(res.total).toBe(1000)
  })
})
