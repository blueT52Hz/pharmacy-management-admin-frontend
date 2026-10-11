import {
  LayoutDashboard, Pill, PackagePlus, ShoppingCart,
  Boxes, ArrowLeftRight, ClipboardCheck, BarChart3, Settings,
  FolderTree, Truck, Users, ReceiptText, ScrollText, ShieldAlert,
  Link2, RefreshCw, UserCog, ShieldCheck, PlugZap,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: { name: '', email: '', avatar: '' },
  // Giữ đúng 1 entry để team-switcher không vỡ ở runtime (nó đọc teams[0]).
  // Task 8 thay switcher này bằng branch switcher lấy dữ liệu từ API.
  teams: [{ name: 'Nhà thuốc', logo: Pill, plan: 'Hệ thống quản lý' }],
  // Mục có `permission` chỉ hiện khi session có quyền đó (lọc ở nav-permission-filter).
  // NavGroup tự ẩn nhóm khi mọi mục bị lọc hết.
  navGroups: [
    {
      title: 'Vận hành',
      items: [
        { title: 'Tổng quan', url: '/', icon: LayoutDashboard, operational: true },
        { title: 'Bán hàng', url: '/pos', icon: ShoppingCart, permission: 'sales_order:sell' },
        { title: 'Hoá đơn', url: '/sales-orders', icon: ReceiptText, permission: 'sales_order:view' },
        { title: 'Nhập kho', url: '/goods-receipts', icon: PackagePlus, permission: 'goods_receipt:view' },
        { title: 'Tồn kho', url: '/stock', icon: Boxes, permission: 'stock:view' },
        { title: 'Điều chuyển', url: '/stock-transfers', icon: ArrowLeftRight, permission: 'stock_transfer:view' },
        { title: 'Kiểm kê', url: '/stock-counts', icon: ClipboardCheck, permission: 'stock_count:view' },
        { title: 'Phân tích thuốc', url: '/drug-interactions', icon: ShieldAlert, operational: true },
      ],
    },
    {
      title: 'Danh mục',
      items: [
        { title: 'Thuốc', url: '/drugs', icon: Pill, permission: 'drug:view' },
        { title: 'Nhóm thuốc', url: '/drug-categories', icon: FolderTree, permission: 'drug_category:view' },
        { title: 'Nhà cung cấp', url: '/suppliers', icon: Truck, permission: 'supplier:view' },
        { title: 'Khách hàng', url: '/customers', icon: Users, permission: 'customer:view' },
      ],
    },
    {
      title: 'Liên thông',
      items: [
        { title: 'Kết nối CSDL Dược', url: '/dqg-connections', icon: PlugZap, permission: 'dqg:view' },
        { title: 'Ghép mã thuốc', url: '/dqg-mapping', icon: Link2, permission: 'dqg:view' },
        { title: 'Nhật ký liên thông', url: '/dqg-queue', icon: RefreshCw, permission: 'dqg:view' },
      ],
    },
    {
      title: 'Hệ thống',
      items: [
        { title: 'Báo cáo', url: '/reports', icon: BarChart3, permission: 'report:view' },
        { title: 'Nhật ký', url: '/audit-logs', icon: ScrollText, permission: 'audit_log:view' },
        { title: 'Người dùng', url: '/users', icon: UserCog, permission: 'user:view' },
        { title: 'Vai trò & quyền', url: '/roles', icon: ShieldCheck, permission: 'role:view' },
        // PHẢI là nhóm có sub-items: search-provider.test.tsx có test
        // click option 'Cài đặt Tài khoản' để kiểm tra nav lồng nhau.
        {
          title: 'Cài đặt',
          icon: Settings,
          items: [
            { title: 'Tài khoản', url: '/settings/account' },
            { title: 'Giao diện', url: '/settings/appearance' },
            { title: 'Hiển thị', url: '/settings/display' },
            { title: 'Thông báo', url: '/settings/notifications' },
          ],
        },
      ],
    },
  ],
}
