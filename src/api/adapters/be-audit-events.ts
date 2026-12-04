/**
 * Danh mục sự kiện nhật ký thao tác — BẢN SAO nhãn của `AUDIT_EVENTS` ở BE
 * (`src/providers/audit-log/audit-events.ts`, audit v2.1). BE là nguồn chuẩn: thêm event mới ở BE thì chép nhãn
 * sang đây; event lạ vẫn hiện nguyên mã (không vỡ màn hình).
 */
export const AUDIT_EVENT_LABELS: Record<string, string> = {
  // Bán hàng
  'ORDER.CREATED': 'Lập hoá đơn',
  'ORDER.ITEMS_REPLACED': 'Sửa dòng hoá đơn',
  'ORDER.DISCOUNT_APPLIED': 'Giảm giá hoá đơn',
  'ORDER.INTERACTION_OVERRIDE': 'Ghi đè cảnh báo tương tác thuốc',
  'ORDER.PAID': 'Thu tiền hoá đơn',
  'ORDER.CANCELLED': 'Huỷ hoá đơn chưa thu',
  'ORDER.AUTO_EXPIRED': 'Hoá đơn tự huỷ (hết hạn giữ hàng)',
  'ORDER.VOID_PAID': 'Huỷ hoá đơn đã thu',
  'PAYMENT.REFUNDED': 'Hoàn tiền cho khách',
  'CUSTOMER.CREATED': 'Tạo khách hàng',
  // Nhập hàng, NCC
  'GOODS_RECEIPT.CREATED': 'Lập phiếu nhập',
  'GOODS_RECEIPT.UPDATED': 'Sửa phiếu nhập',
  'GOODS_RECEIPT.CONFIRMED': 'Hoàn thành phiếu nhập',
  'GOODS_RECEIPT.META_UPDATED': 'Sửa thông tin phiếu nhập',
  'GOODS_RECEIPT.PAYMENT_UPDATED': 'Sửa tiền trả NCC của phiếu nhập',
  'GOODS_RECEIPT.CANCELLED': 'Huỷ phiếu nhập',
  'SUPPLIER_PAYMENT.CREATED': 'Lập phiếu chi NCC',
  'SUPPLIER_PAYMENT.CANCELLED': 'Huỷ phiếu chi NCC',
  'SUPPLIER_DEBT.ADJUSTED': 'Điều chỉnh công nợ NCC',
  'SUPPLIER_DEBT.ADJUSTMENT_CANCELLED': 'Huỷ điều chỉnh công nợ NCC',
  'SUPPLIER.CREATED': 'Tạo nhà cung cấp',
  'SUPPLIER.UPDATED': 'Sửa nhà cung cấp',
  'SUPPLIER.STATUS_CHANGED': 'Đổi trạng thái nhà cung cấp',
  'SUPPLIER.DELETED': 'Xoá nhà cung cấp',
  'SUPPLIER_GROUP.CREATED': 'Tạo nhóm NCC',
  'SUPPLIER_GROUP.UPDATED': 'Sửa nhóm NCC',
  'SUPPLIER_GROUP.STATUS_CHANGED': 'Đổi trạng thái nhóm NCC',
  'SUPPLIER_GROUP.DELETED': 'Xoá nhóm NCC',
  // Kho
  'BRANCH_PRODUCT.UPSERTED': 'Đặt ngưỡng tồn chi nhánh',
  'BRANCH_PRODUCT.DELETED': 'Xoá ngưỡng tồn chi nhánh',
  'BATCH.STATUS_CHANGED': 'Đổi trạng thái lô',
  'BATCH.RECALLED': 'Thu hồi lô',
  'STOCK.OPENING': 'Nhập tồn đầu kỳ',
  'STOCK_ADJUSTMENT.CREATED': 'Lập phiếu điều chỉnh kho',
  'STOCK_ADJUSTMENT.UPDATED': 'Sửa phiếu điều chỉnh kho',
  'STOCK_ADJUSTMENT.CONFIRMED': 'Hoàn thành phiếu điều chỉnh kho',
  'STOCK_ADJUSTMENT.CANCELLED': 'Huỷ phiếu điều chỉnh kho',
  'DISPOSAL.CREATED': 'Lập phiếu xuất huỷ',
  'DISPOSAL.UPDATED': 'Sửa phiếu xuất huỷ',
  'DISPOSAL.CONFIRMED': 'Hoàn thành phiếu xuất huỷ',
  'DISPOSAL.CANCELLED': 'Huỷ phiếu xuất huỷ',
  'PURCHASE_RETURN.CREATED': 'Lập phiếu trả hàng NCC',
  'PURCHASE_RETURN.UPDATED': 'Sửa phiếu trả hàng NCC',
  'PURCHASE_RETURN.CONFIRMED': 'Hoàn thành phiếu trả hàng NCC',
  'PURCHASE_RETURN.CANCELLED': 'Huỷ phiếu trả hàng NCC',
  'TRANSFER.CREATED': 'Lập phiếu điều chuyển',
  'TRANSFER.UPDATED': 'Sửa phiếu điều chuyển',
  'TRANSFER.SHIPPED': 'Gửi hàng điều chuyển',
  'TRANSFER.RECEIVED': 'Nhận đủ hàng điều chuyển',
  'TRANSFER.RECEIVED_SHORT': 'Nhận thiếu hàng điều chuyển',
  'TRANSFER.CANCELLED': 'Huỷ phiếu điều chuyển',
  // Hàng hoá, giá
  'PRODUCT.CREATED': 'Tạo hàng hoá',
  'PRODUCT.UPDATED': 'Sửa hàng hoá',
  'PRODUCT.STATUS_CHANGED': 'Đổi trạng thái hàng hoá',
  'PRODUCT.DELETED': 'Xoá hàng hoá',
  'PRODUCT.CONTROL_FLAGS_CHANGED': 'Đổi cờ kê đơn / kiểm soát của hàng',
  'PRODUCT.PRICE_CHANGED': 'Đổi giá bán hàng hoá',
  'PRICE_BOOK.CREATED': 'Tạo bảng giá',
  'PRICE_BOOK.UPDATED': 'Sửa bảng giá',
  'PRICE_BOOK.STATUS_CHANGED': 'Đổi trạng thái bảng giá',
  'PRICE_BOOK.DELETED': 'Xoá bảng giá',
  'PRICE_BOOK.FORMULA_CLEARED': 'Bỏ công thức bảng giá',
  'PRICE_BOOK.ITEMS_SET': 'Sửa giá trong bảng giá',
  'PRICE_BOOK.FORMULA_APPLIED': 'Áp công thức bảng giá',
  'DRUG.SYNCED': 'Đồng bộ danh mục thuốc CSDL Dược',
  'DRUG.CREATED': 'Tạo thuốc nhập tay từ tờ HDSD',
  'DRUG.UPDATED': 'Sửa thuốc nhập tay',
  'DRUG_LEAFLET.APPROVED': 'Duyệt tờ HDSD',
  'DRUG_LEAFLET.ATTACHED': 'Gắn tờ HDSD vào thuốc',
  // Báo cáo (Đợt 3 BE)
  'REPORT.RECONCILE_MISMATCH': 'Đối soát doanh thu phát hiện lệch',
  'REPORT.RECONCILE_TRIGGERED': 'Chạy đối soát doanh thu thủ công',
  // Danh mục
  'CATEGORY.CREATED': 'Tạo nhóm hàng',
  'CATEGORY.UPDATED': 'Sửa nhóm hàng',
  'CATEGORY.STATUS_CHANGED': 'Đổi trạng thái nhóm hàng',
  'CATEGORY.DELETED': 'Xoá nhóm hàng',
  'MANUFACTURER.CREATED': 'Tạo hãng sản xuất',
  'MANUFACTURER.UPDATED': 'Sửa hãng sản xuất',
  'MANUFACTURER.STATUS_CHANGED': 'Đổi trạng thái hãng sản xuất',
  'MANUFACTURER.DELETED': 'Xoá hãng sản xuất',
  'UNIT.CREATED': 'Tạo đơn vị tính',
  'UNIT.UPDATED': 'Sửa đơn vị tính',
  'UNIT.STATUS_CHANGED': 'Đổi trạng thái đơn vị tính',
  'UNIT.DELETED': 'Xoá đơn vị tính',
  'INTERNAL_USE_TYPE.CREATED': 'Tạo loại xuất nội bộ',
  'INTERNAL_USE_TYPE.UPDATED': 'Sửa loại xuất nội bộ',
  'INTERNAL_USE_TYPE.STATUS_CHANGED': 'Đổi trạng thái loại xuất nội bộ',
  'INTERNAL_USE_TYPE.DELETED': 'Xoá loại xuất nội bộ',
  'LOCATION.CREATED': 'Tạo vị trí kệ',
  'ROUTE.CREATED': 'Tạo đường dùng',
  // Hệ thống, phân quyền
  'BRANCH.CREATED': 'Tạo chi nhánh',
  'BRANCH.UPDATED': 'Sửa chi nhánh',
  'BRANCH.DELETED': 'Xoá chi nhánh',
  'USER.CREATED': 'Tạo người dùng',
  'USER.UPDATED': 'Sửa người dùng',
  'USER.STATUS_CHANGED': 'Khoá / mở khoá người dùng',
  'USER.DELETED': 'Xoá người dùng',
  'USER.ROLE_CHANGED': 'Đổi vai trò người dùng',
  'ROLE.CREATED': 'Tạo vai trò',
  'ROLE.DELETED': 'Xoá vai trò',
  'ROLE.PERMISSIONS_CHANGED': 'Sửa quyền của vai trò',
  'SYSTEM_SETTING.UPDATED': 'Sửa cấu hình hệ thống',
}

/** Tên đối tượng theo tiền tố event — dùng dịch các event cũ không có trong danh mục. */
const EVENT_SUBJECT_LABELS: Record<string, string> = {
  ORDER: 'hoá đơn', PAYMENT: 'thanh toán', CUSTOMER: 'khách hàng', GOODS_RECEIPT: 'phiếu nhập',
  SUPPLIER_PAYMENT: 'phiếu chi NCC', SUPPLIER_DEBT: 'điều chỉnh công nợ NCC', SUPPLIER: 'nhà cung cấp',
  SUPPLIER_GROUP: 'nhóm NCC', BRANCH_PRODUCT: 'ngưỡng tồn chi nhánh', BATCH: 'lô hàng', STOCK: 'tồn kho',
  STOCK_ADJUSTMENT: 'phiếu điều chỉnh kho', DISPOSAL: 'phiếu xuất huỷ', PURCHASE_RETURN: 'phiếu trả hàng NCC',
  TRANSFER: 'phiếu điều chuyển', PRODUCT: 'hàng hoá', PRICE_BOOK: 'bảng giá', DRUG: 'danh mục thuốc',
  CATEGORY: 'nhóm hàng', MANUFACTURER: 'hãng sản xuất', UNIT: 'đơn vị tính', INTERNAL_USE_TYPE: 'loại xuất nội bộ',
  LOCATION: 'vị trí kệ', ROUTE: 'đường dùng', SHELF_LOCATION: 'vị trí kệ', ADMINISTRATION_ROUTE: 'đường dùng',
  BRANCH: 'chi nhánh', USER: 'người dùng', ROLE: 'vai trò', REPORT: 'báo cáo', SYSTEM_SETTING: 'cấu hình hệ thống',
}
const EVENT_VERB_LABELS: Record<string, string> = {
  CREATED: 'Tạo', UPDATED: 'Sửa', DELETED: 'Xoá', STATUS_CHANGED: 'Đổi trạng thái', CONFIRMED: 'Hoàn thành',
  CANCELLED: 'Huỷ', UPSERTED: 'Cập nhật',
}

/**
 * Nhãn tiếng Việt của event. Ngoài danh mục (vd `GOODS_RECEIPT.STATUS_CHANGED` — BE tự gán cho dòng nhật ký CŨ khi
 * nâng cấp v2.1 theo công thức `<LOẠI>.<CREATED|UPDATED|DELETED|STATUS_CHANGED>`) → ghép "Động từ + đối tượng";
 * không ghép được thì giữ nguyên mã.
 */
export function auditEventLabel(event: string | null | undefined): string | null {
  if (!event) return null
  const known = AUDIT_EVENT_LABELS[event]
  if (known) return known
  const [subject, verb] = event.split('.')
  const s = EVENT_SUBJECT_LABELS[subject]
  const v = EVENT_VERB_LABELS[verb]
  return s && v ? `${v} ${s}` : event
}

/** Nhóm event theo tiền tố cho ô lọc nhiều lựa chọn. */
const EVENT_GROUPS: { label: string; prefixes: string[] }[] = [
  { label: 'Bán hàng', prefixes: ['ORDER', 'PAYMENT', 'CUSTOMER'] },
  { label: 'Nhập hàng & NCC', prefixes: ['GOODS_RECEIPT', 'SUPPLIER_PAYMENT', 'SUPPLIER_DEBT', 'SUPPLIER', 'SUPPLIER_GROUP'] },
  { label: 'Kho', prefixes: ['BRANCH_PRODUCT', 'BATCH', 'STOCK', 'STOCK_ADJUSTMENT', 'DISPOSAL', 'PURCHASE_RETURN', 'TRANSFER'] },
  { label: 'Hàng hoá & giá', prefixes: ['PRODUCT', 'PRICE_BOOK', 'DRUG'] },
  { label: 'Báo cáo', prefixes: ['REPORT'] },
  { label: 'Danh mục', prefixes: ['CATEGORY', 'MANUFACTURER', 'UNIT', 'INTERNAL_USE_TYPE', 'LOCATION', 'ROUTE'] },
  { label: 'Hệ thống & phân quyền', prefixes: ['BRANCH', 'USER', 'ROLE', 'SYSTEM_SETTING'] },
]

/** Lựa chọn lọc event (BE nhận tối đa 20 event mỗi lần lọc). Nhãn kèm nhóm để dễ tìm trong danh sách dài. */
export const AUDIT_EVENT_OPTIONS = Object.keys(AUDIT_EVENT_LABELS).map((value) => {
  const prefix = value.split('.')[0]
  const group = EVENT_GROUPS.find((g) => g.prefixes.includes(prefix))?.label
  return { value, label: group ? `${AUDIT_EVENT_LABELS[value]} · ${group}` : AUDIT_EVENT_LABELS[value] }
})

/** BE `event=` tối đa 20 mã. */
export const AUDIT_EVENT_FILTER_MAX = 20

/** Mức nghiêm trọng BE: 0 thường, 1 đáng chú ý, 2 cần soát (vd huỷ hoá đơn đã thu, đổi vai trò, sửa quyền). */
export type AuditSeverity = 0 | 1 | 2
export const AUDIT_SEVERITY_LABELS: Record<AuditSeverity, string> = {
  0: 'Thường',
  1: 'Đáng chú ý',
  2: 'Cần soát',
}
export const AUDIT_SEVERITY_BADGE_CLASS: Record<AuditSeverity, string> = {
  0: 'border-transparent bg-muted text-muted-foreground',
  1: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  2: 'border-destructive/30 bg-destructive/10 text-destructive',
}
