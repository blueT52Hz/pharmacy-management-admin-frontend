import { isRealDomain, type MockDomain } from '@/api/real-domains'

/** Một mục: đường dẫn, kèm domain phải là BE thật (màn còn chạy mock đọc store chi nhánh → không bật). */
export type ChainViewRoute = string | { path: string; real: MockDomain }

/**
 * Màn HỖ TRỢ chế độ "Toàn chuỗi" — khai báo DUY NHẤT ở đây. Màn không có trong danh sách bị `ChainViewGate` chặn
 * (bắt chọn chi nhánh trước khi render), nên màn ghi / màn chưa kiểm không bao giờ ngầm dùng chi nhánh làm việc.
 *
 * Điều kiện vào danh sách: màn chỉ XEM ở chế độ toàn chuỗi, có phân trang ở BE, đọc được khi không gửi `branchId`
 * (BE: ADMIN không gửi → toàn chuỗi, `scopedBranchFilter`), và dữ liệu theo chi nhánh có cột/nhãn Chi nhánh.
 * Đường dẫn = route id bỏ `/_authenticated` và dấu `/` cuối; `/*` = mọi route con. Mục có `real` chỉ bật khi domain
 * đó đã chạy BE thật (chế độ mock lọc theo chi nhánh làm việc ở client → chặn).
 */
export const CHAIN_VIEW_ROUTES: readonly ChainViewRoute[] = [
  // Hàng hoá
  '/products', // Danh mục hàng hoá — vốn không phụ thuộc chi nhánh
  { path: '/branch-products', real: 'branch-product' }, // ▸ từng chi nhánh, đọc phạm vi qua useBranchViewScope
  '/national-drugs',
  '/drug-interactions',
  // Danh mục chung toàn chuỗi
  '/manufacturers',
  '/drug-categories',
  '/units',
  '/suppliers',
  '/branches',
  '/users',
  '/roles',
  '/audit-logs',
  '/security-events',
  '/settings',
  '/settings/*',
  // Danh sách phiếu (BE phân trang, không gửi branchId, cột Chi nhánh đầu bảng)
  { path: '/goods-receipts', real: 'goods-receipt' },
  { path: '/purchase-returns', real: 'purchase-return' },
  { path: '/disposals', real: 'disposal' },
  { path: '/internal-uses', real: 'internal-use' },
  { path: '/stock-counts', real: 'stock-count' },
  { path: '/sales-orders', real: 'sales-order' },
  // Kho: màn có sẵn lựa chọn "Tất cả chi nhánh" + cột Chi nhánh
  { path: '/stock-ledger', real: 'stock' },
  { path: '/batches', real: 'stock' },
  // Trang phụ không đọc dữ liệu chi nhánh
  '/errors/*',
  '/coming-soon/*',
]

/** Route id (`/_authenticated/goods-receipts/`) → đường dẫn so khớp (`/goods-receipts`). */
export function normalizeRouteId(routeId: string): string {
  const path = routeId.replace(/^\/_authenticated/, '').replace(/\/+$/, '')
  return path === '' ? '/' : path
}

/** Route (id hoặc đường dẫn đã chuẩn hoá) có dùng được ở Toàn chuỗi không. */
export function isChainViewRoute(
  routeId: string,
  routes: readonly ChainViewRoute[] = CHAIN_VIEW_ROUTES,
  isReal: (d: MockDomain) => boolean = isRealDomain
): boolean {
  const path = normalizeRouteId(routeId)
  return routes.some((r) => {
    const p = typeof r === 'string' ? r : r.path
    if (typeof r !== 'string' && !isReal(r.real)) return false
    return p.endsWith('/*') ? path.startsWith(p.slice(0, -1)) : path === p
  })
}
