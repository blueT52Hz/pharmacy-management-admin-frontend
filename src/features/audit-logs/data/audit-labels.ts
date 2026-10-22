import type { AuditAction } from '@/api/contract'
import { BE_AUDIT_ENTITY_LABELS } from '@/api/adapters/be-audit-describe'

/**
 * Nhãn tiếng Việt cho `entityType` của nhật ký. Chuỗi gốc do handler ghi
 * (xem mocks/handlers), nên bảng này phải khớp; loại lạ hiện nguyên chuỗi.
 */
export const ENTITY_TYPE_LABELS: Record<string, string> = {
  drug: 'Hàng hóa',
  drug_category: 'Nhóm hàng',
  route: 'Đường dùng',
  location: 'Vị trí',
  supplier: 'Nhà cung cấp',
  supplier_group: 'Nhóm nhà cung cấp',
  supplier_payment: 'Phiếu thanh toán NCC',
  supplier_debt_adjustment: 'Phiếu điều chỉnh nợ NCC',
  customer: 'Khách hàng',
  customer_group: 'Nhóm khách hàng',
  customer_address: 'Địa chỉ nhận hàng',
  store_settings: 'Thiết lập cửa hàng',
  goods_receipt: 'Phiếu nhập',
  sales_order: 'Hoá đơn',
  stock_transfer: 'Phiếu điều chuyển',
  stock_count: 'Phiếu kiểm kê',
  internal_use: 'Phiếu xuất dùng nội bộ',
  internal_use_type: 'Loại xuất',
  disposal: 'Phiếu xuất hủy',
  purchase_return: 'Phiếu trả hàng nhập',
  user: 'Người dùng',
  role: 'Vai trò',
}

/**
 * Tra nhãn cả loại mock (số ít) lẫn loại BE (số nhiều, `BE_AUDIT_ENTITY_LABELS`). Không gộp vào
 * `ENTITY_TYPE_LABELS` để ô lọc của bảng mock không đổi danh sách lựa chọn.
 */
export const entityTypeLabel = (t: string) =>
  ENTITY_TYPE_LABELS[t] ?? BE_AUDIT_ENTITY_LABELS[t] ?? t

/** Màu badge theo hành động: xoá/ngừng dùng nổi bật, tạo mới nhẹ nhàng. */
export const AUDIT_ACTION_BADGE_CLASS: Record<AuditAction, string> = {
  create: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  update: 'bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-400',
  status_change: 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400',
  override: 'bg-destructive/10 text-destructive border-destructive/20',
  deactivate: 'bg-muted text-muted-foreground',
  activate: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  delete: 'bg-destructive/10 text-destructive border-destructive/20',
}
