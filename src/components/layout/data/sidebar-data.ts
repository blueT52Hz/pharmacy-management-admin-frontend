import {
  LayoutDashboard, Pill, ShoppingCart, Package, Truck, ReceiptText, Users,
  Stethoscope, IdCard, Wallet, BarChart3, Landmark, PlugZap, Link2, RefreshCw,
  ScrollText, Settings, ShieldAlert, Store, History,
} from 'lucide-react'
import { type NavSubItem, type SidebarData } from '../types'

/**
 * Mục có trong menu KiotViet nhưng app chưa xây dựng: trỏ tới trang giữ chỗ
 * `/coming-soon/<slug>`, hiện mờ kèm icon "Sắp có". `operational` để superadmin
 * (chỉ quản trị) không thấy các mục nghiệp vụ này.
 */
function soon(title: string, slug: string, group?: string): NavSubItem {
  return { title, url: `/coming-soon/${slug}`, group, comingSoon: true, operational: true }
}

export const sidebarData: SidebarData = {
  user: { name: '', email: '', avatar: '' },
  // Còn lại từ template; ô chọn chi nhánh (team-switcher) lấy dữ liệu từ `useBranches`, không đọc mục này.
  teams: [{ name: 'Nhà thuốc', logo: Pill, plan: 'Hệ thống quản lý' }],
  // Bố cục theo menu header KiotViet: menu chính → nhóm con (`group`) → mục.
  // Mục có `permission` chỉ hiện khi session có quyền đó (lọc ở nav-permission-filter,
  // lọc cả mục con). NavGroup tự ẩn nhóm khi mọi mục bị lọc hết.
  navGroups: [
    {
      title: 'Quản lý',
      items: [
        { title: 'Tổng quan', url: '/', icon: LayoutDashboard, operational: true },
        { title: 'Bán hàng', url: '/pos', icon: ShoppingCart, permission: 'order:create' },
        {
          title: 'Hàng hóa',
          icon: Package,
          items: [
            { title: 'Danh mục hàng hoá', url: '/products', group: 'Hàng hóa', permission: 'product:read' },
            { title: 'Hàng hoá chi nhánh', url: '/branch-products', group: 'Hàng hóa', permission: 'stock:read' },
            { title: 'Danh sách thuốc', url: '/drug-catalog', group: 'Hàng hóa', permission: 'product:read' },
            { title: 'Nhóm hàng', url: '/drug-categories', group: 'Hàng hóa', permission: 'category:read' },
            { title: 'Đơn vị tính', url: '/units', group: 'Hàng hóa', permission: 'unit:read' },
            { title: 'Nhà sản xuất', url: '/manufacturers', group: 'Hàng hóa', permission: 'manufacturer:read' },
            { title: 'Thiết lập giá', url: '/price-book', group: 'Hàng hóa', permission: 'product:read', chainWideOnly: true },
            { title: 'Phân tích thuốc', url: '/drug-interactions', group: 'Hàng hóa', operational: true },
            { title: 'Danh mục tương tác', url: '/interaction-catalog', group: 'Hàng hóa' },
            { title: 'Lô hàng', url: '/batches', group: 'Kho hàng', permission: 'stock:read' },
            { title: 'Sổ kho', url: '/stock-ledger', group: 'Kho hàng', permission: 'stock:read' },
            { title: 'Kiểm kho', url: '/stock-counts', group: 'Kho hàng', permission: 'stock-adjustment:read' },
            { title: 'Điều chuyển', url: '/stock-transfers', group: 'Kho hàng', permission: 'transfer:read' },
            { title: 'Xuất dùng nội bộ', url: '/internal-uses', group: 'Kho hàng', permission: 'stock-adjustment:read' },
            { title: 'Xuất huỷ', url: '/disposals', group: 'Kho hàng', permission: 'stock-adjustment:read' },
          ],
        },
        {
          title: 'Mua hàng',
          icon: Truck,
          items: [
            { title: 'Nhà cung cấp', url: '/suppliers', group: 'Nhà cung cấp', permission: 'supplier:read' },
            soon('Hóa đơn đầu vào', 'purchase-einvoices', 'Nhà cung cấp'),
            { title: 'Nhập hàng', url: '/goods-receipts', group: 'Mua hàng', permission: 'goods-receipt:read' },
            { title: 'Trả hàng nhập', url: '/purchase-returns', group: 'Mua hàng', permission: 'stock-adjustment:read' },
          ],
        },
        {
          title: 'Đơn hàng',
          icon: ReceiptText,
          items: [
            soon('Đặt hàng', 'orders', 'Đơn hàng'),
            { title: 'Hóa đơn', url: '/sales-orders', group: 'Đơn hàng', permission: 'order:read' },
            soon('Trả hàng', 'returns', 'Đơn hàng'),
          ],
        },
        { title: 'Khách hàng', url: '/customers', icon: Users, permission: 'customer:read' },
        {
          title: 'Bác sĩ',
          icon: Stethoscope,
          items: [soon('Bác sĩ', 'doctors'), soon('Đơn thuốc mẫu', 'sample-prescriptions')],
        },
        {
          title: 'Nhân viên',
          icon: IdCard,
          items: [
            { title: 'Danh sách nhân viên', url: '/users', permission: 'user:read' },
            soon('Lịch làm việc', 'work-schedule'),
            soon('Bảng chấm công', 'timesheet'),
            soon('Bảng lương', 'paysheet'),
            soon('Bảng hoa hồng', 'commission'),
            { title: 'Vai trò & quyền', url: '/roles', permission: 'permission:read' },
          ],
        },
        { title: 'Sổ quỹ', url: '/coming-soon/cash-flow', icon: Wallet, comingSoon: true, operational: true },
        {
          title: 'Báo cáo',
          icon: BarChart3,
          items: [
            soon('Kinh doanh', 'sale-analysis', 'Phân tích'),
            soon('Hàng hóa', 'product-analysis', 'Phân tích'),
            soon('Khách hàng', 'customer-analysis', 'Phân tích'),
            soon('Hiệu quả', 'finance-analysis', 'Phân tích'),
            { title: 'Doanh thu & tồn kho', url: '/reports', group: 'Báo cáo', permission: 'report:read' },
            { title: 'Đối soát doanh thu', url: '/reconcile-runs', group: 'Báo cáo', permission: 'report:reconcile' },
            { title: 'Cuối ngày', url: '/end-of-day-report', group: 'Báo cáo', permission: 'report:read' },
            { title: 'Nhà cung cấp', url: '/supplier-report', group: 'Báo cáo', permission: 'report:read' },
            { title: 'Nhân viên', url: '/staff-report', group: 'Báo cáo', permission: 'report:read' },
            { title: 'Chatbot AI', url: '/chatbot-stats', group: 'Báo cáo', permission: 'assistant-usage:read' },
            { title: 'OCR', url: '/ocr-stats', group: 'Báo cáo', permission: 'ocr-usage:read' },
            soon('Tài chính', 'financial-report', 'Báo cáo'),
          ],
        },
        {
          title: 'Thuế & Kế toán',
          icon: Landmark,
          items: [soon('Thuế & Kế toán', 'tax-declaration'), soon('Hóa đơn điện tử', 'e-invoices')],
        },
      ],
    },
    {
      title: 'Liên thông',
      items: [
        { title: 'Kết nối CSDL Dược', url: '/dqg-connections', icon: PlugZap, permission: 'dqg:read' },
        { title: 'Ghép mã thuốc', url: '/dqg-mapping', icon: Link2, permission: 'dqg:read' },
        { title: 'Lịch sử đồng bộ', url: '/drug-sync', icon: History, permission: 'drug:conflict:read', badgeKey: 'drug-conflicts' },
        { title: 'Nhật ký liên thông', url: '/dqg-queue', icon: RefreshCw, permission: 'dqg:read' },
      ],
    },
    {
      title: 'Hệ thống',
      items: [
        // Mọi vai trò có `branch:read` đều thấy; vai trò phạm vi chi nhánh chỉ xem được chi nhánh của mình.
        { title: 'Chi nhánh', url: '/branches', icon: Store, permission: 'branch:read' },
        { title: 'Nhật ký', url: '/audit-logs', icon: ScrollText, permission: 'audit-log:read' },
        { title: 'Sự kiện bảo mật', url: '/security-events', icon: ShieldAlert, permission: 'security-event:read' },
        // PHẢI là nhóm có sub-items: search-provider.test.tsx có test
        // click option 'Cài đặt Tài khoản' để kiểm tra nav lồng nhau.
        {
          title: 'Cài đặt',
          icon: Settings,
          items: [
            { title: 'Hàng hóa', url: '/settings/products' },
            { title: 'Khách hàng', url: '/settings/customers' },
            { title: 'Thanh toán', url: '/settings/payment', permission: 'system-setting:read' },
            { title: 'OCR', url: '/settings/ocr', permission: 'system-setting:read' },
            { title: 'AI', url: '/settings/ai', permission: 'system-setting:read' },
            { title: 'Liên thông CSDL Dược', url: '/settings/dqg', permission: 'system-setting:read' },
            { title: 'Hỗ trợ (QR, Link)', url: '/settings/support', permission: 'system-setting:update' },
            { title: 'Tài khoản', url: '/settings/account' },
            { title: 'Giao diện', url: '/settings/appearance' },
          ],
        },
      ],
    },
  ],
}
