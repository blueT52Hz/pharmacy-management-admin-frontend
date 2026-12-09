import { isRealDomain, type MockDomain } from '@/api/real-domains'

/** Một mục: đường dẫn, kèm domain (một hoặc nhiều — phải TẤT CẢ là BE thật; màn còn chạy mock đọc store chi nhánh → không bật). */
export type ChainViewRoute = string | { path: string; real: MockDomain | readonly MockDomain[] }

/**
 * Màn HỖ TRỢ chế độ "Toàn chuỗi" — khai báo DUY NHẤT ở đây. Màn không có trong danh sách bị `ChainViewGate` chặn
 * (bắt chọn chi nhánh trước khi render), nên màn ghi ngầm dùng chi nhánh làm việc không bao giờ lọt.
 *
 * Điều kiện vào danh sách: màn đọc được khi không gửi `branchId` (BE: ADMIN không gửi → toàn chuỗi,
 * `scopedBranchFilter`; Thiết lập giá chỉ có giá chung, không phụ thuộc chi nhánh),
 * hoặc dữ liệu theo chi nhánh có cột/nhãn Chi nhánh. Màn ghi không có ngữ cảnh chi nhánh tường minh vẫn bị chặn.
 * Đường dẫn = route id bỏ `/_authenticated` và dấu `/` cuối; `/*` = mọi route con. Mục có `real` chỉ bật khi domain
 * đó đã chạy BE thật (chế độ mock lọc theo chi nhánh làm việc ở client → chặn).
 */
export const CHAIN_VIEW_ROUTES: readonly ChainViewRoute[] = [
  // Hàng hoá
  '/products', // Danh mục hàng hoá — vốn không phụ thuộc chi nhánh
  { path: '/branch-products', real: 'branch-product' }, // ▸ từng chi nhánh, đọc phạm vi qua useBranchViewScope
  '/drug-catalog',
  '/drug-interactions',
  '/interaction-catalog', // dữ liệu chung toàn chuỗi, không theo chi nhánh
  '/interaction-catalog/*', // gồm trang Góp ý / Báo lỗi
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
  // Thiết lập giá: giá chung toàn hệ thống (chỉ admin), không phụ thuộc chi nhánh làm việc.
  '/price-book',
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
  // Tổng quan: mọi thẻ đọc phạm vi qua useBranchViewScope, Toàn chuỗi thêm bảng theo chi nhánh. Thẻ kho/phiếu đọc BE
  // không gửi branchId; mock đếm từ store một chi nhánh → chặn tới khi các domain này thật.
  { path: '/', real: ['stock', 'stock-transfer', 'goods-receipt', 'stock-count'] },
  // Báo cáo: mặc định gộp cả chuỗi (branchIds bỏ trống — BE và mock đều hiểu = mọi chi nhánh được xem), có bảng theo
  // chi nhánh; Sắp hết hàng chia theo từng chi nhánh.
  '/reports',
  // Thống kê AI: số liệu toàn hệ thống, chỉ xem, không đọc/ghi dữ liệu chi nhánh.
  '/chatbot-stats',
  '/ocr-stats',
  // Báo cáo cuối ngày / nhân viên / NCC: chỉ có BE (không mock). Toàn chuỗi mặc định gộp cả chuỗi (branchIds bỏ trống —
  // ADMIN = mọi chi nhánh, PM = chi nhánh mình); cuối ngày + NCC thêm bảng theo chi nhánh, nhân viên có cột Chi nhánh.
  { path: '/end-of-day-report', real: 'report' },
  { path: '/staff-report', real: 'report' },
  { path: '/supplier-report', real: 'report' },
  '/reconcile-runs', // Đối soát doanh thu: BE luôn tính toàn chuỗi (không có tham số chi nhánh), chỉ ADMIN
  // Liên thông CSDL Dược — dữ liệu dùng chung cả chuỗi (không gửi branchId của chi nhánh làm việc)
  '/drug-sync', // Lịch sử đồng bộ thuốc + đơn vị (dialog chi tiết dùng state, không có route con)
  '/dqg-mapping', // Ghép mã thuốc / đơn vị
  '/dqg-connections', // Tài khoản chuỗi + danh sách mọi chi nhánh (branchId chỉ ở path của từng dòng)
  '/dqg-queue', // Nhật ký liên thông: không gửi branchId = mọi chi nhánh được xem, có cột Chi nhánh + ô lọc Chi nhánh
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
    if (typeof r !== 'string' && !(typeof r.real === 'string' ? [r.real] : r.real).every(isReal)) return false
    return p.endsWith('/*') ? path.startsWith(p.slice(0, -1)) : path === p
  })
}
