import { describe, expect, it } from 'vitest'
import { isChainViewRoute, normalizeRouteId, type ChainViewRoute } from './chain-view-routes'

describe('normalizeRouteId', () => {
  it('bỏ /_authenticated và dấu / cuối', () => {
    expect(normalizeRouteId('/_authenticated/goods-receipts/')).toBe('/goods-receipts')
    expect(normalizeRouteId('/_authenticated/goods-receipts/new')).toBe('/goods-receipts/new')
    expect(normalizeRouteId('/_authenticated/')).toBe('/')
  })
})

describe('isChainViewRoute', () => {
  const allReal = () => true

  it('danh mục chung + danh sách phiếu (BE thật) dùng được Toàn chuỗi', () => {
    for (const id of ['/_authenticated/products/', '/_authenticated/manufacturers/', '/_authenticated/users/',
      '/_authenticated/branch-products/', '/_authenticated/goods-receipts/', '/_authenticated/stock-counts/',
      '/_authenticated/sales-orders/', '/_authenticated/settings/account', '/_authenticated/',
      '/_authenticated/reports/', '/_authenticated/end-of-day-report/', '/_authenticated/staff-report/',
      '/_authenticated/supplier-report/', '/_authenticated/interaction-catalog/', '/_authenticated/interaction-catalog/feedback',
      // Thiết lập giá: giá chung toàn hệ thống, không dùng chi nhánh làm việc.
      '/_authenticated/price-book/'])
      expect(isChainViewRoute(id, undefined, allReal), id).toBe(true)
  })

  it('màn liên thông CSDL Dược dùng chung cả chuỗi dùng được Toàn chuỗi (kể cả khi mock)', () => {
    for (const id of ['/_authenticated/drug-sync/', '/_authenticated/dqg-mapping/', '/_authenticated/dqg-connections/',
      '/_authenticated/dqg-queue/'])
      expect(isChainViewRoute(id, undefined, () => false), id).toBe(true)
  })

  it('màn ghi / editor / POS bị chặn', () => {
    for (const id of ['/_authenticated/pos/', '/_authenticated/goods-receipts/new',
      '/_authenticated/goods-receipts/$id', '/_authenticated/stock-counts/new', '/_authenticated/stock-transfers/',
      '/_authenticated/customers/'])
      expect(isChainViewRoute(id, undefined, allReal), id).toBe(false)
  })

  it('mục gắn domain chỉ bật khi domain đó chạy BE thật (mock đọc store chi nhánh → chặn)', () => {
    const routes: ChainViewRoute[] = ['/units', { path: '/goods-receipts', real: 'goods-receipt' }]
    expect(isChainViewRoute('/_authenticated/goods-receipts/', routes, () => false)).toBe(false)
    expect(isChainViewRoute('/_authenticated/goods-receipts/', routes, () => true)).toBe(true)
    expect(isChainViewRoute('/_authenticated/units/', routes, () => false)).toBe(true)
  })

  it('mục gắn nhiều domain chỉ bật khi TẤT CẢ đều thật (Tổng quan ở chế độ mock bị chặn)', () => {
    const routes: ChainViewRoute[] = [{ path: '/', real: ['stock', 'stock-transfer'] }]
    expect(isChainViewRoute('/_authenticated/', routes, (d) => d === 'stock')).toBe(false)
    expect(isChainViewRoute('/_authenticated/', routes, () => true)).toBe(true)
    expect(isChainViewRoute('/_authenticated/', undefined, () => false)).toBe(false)
    // Báo cáo không gắn domain: mock cũng gộp được mọi chi nhánh.
    expect(isChainViewRoute('/_authenticated/reports/', undefined, () => false)).toBe(true)
    // Cuối ngày / nhân viên / NCC chỉ có BE thật (domain report): mock → chặn.
    for (const id of ['/_authenticated/end-of-day-report/', '/_authenticated/staff-report/', '/_authenticated/supplier-report/']) {
      expect(isChainViewRoute(id, undefined, (d) => d === 'report'), id).toBe(true)
      expect(isChainViewRoute(id, undefined, () => false), id).toBe(false)
    }
  })

  it('/* khớp route con, không khớp route cùng tiền tố', () => {
    const routes: ChainViewRoute[] = ['/settings/*']
    expect(isChainViewRoute('/settings/display', routes)).toBe(true)
    expect(isChainViewRoute('/settings-x', routes)).toBe(false)
  })
})
