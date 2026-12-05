/**
 * Dựng nhãn đối tượng + tóm tắt thay đổi cho nhật ký BE. BE chỉ lưu before/after (jsonb) nên FE tự mô tả.
 * before/after có thể null hoặc hình dạng lạ → mọi truy cập đều phòng thủ, không bao giờ throw.
 */
import { BE_AUDIT_SYSTEM_SETTING_FIELD_LABELS } from './be-audit-system-setting-labels'
import { formatVnDateTime } from '@/lib/vn-time'

export const BE_AUDIT_ENTITY_LABELS: Record<string, string> = {
  products: 'Hàng hóa',
  suppliers: 'Nhà cung cấp',
  supplier_groups: 'Nhóm nhà cung cấp',
  supplier_payments: 'Phiếu chi NCC',
  supplier_debt_adjustments: 'Điều chỉnh nợ NCC',
  goods_receipts: 'Phiếu nhập',
  stock_batches: 'Lô hàng',
  stock_transfers: 'Phiếu điều chuyển',
  stock_adjustments: 'Phiếu điều chỉnh kho',
  branch_products: 'Ngưỡng tồn chi nhánh',
  orders: 'Hoá đơn',
  // Audit v2.1: `users` gồm cả tài khoản nhân viên (USER.*) lẫn khách tạo tại quầy (CUSTOMER.CREATED).
  users: 'Người dùng / khách',
  categories: 'Nhóm hàng',
  manufacturers: 'Hãng sản xuất',
  units: 'Đơn vị tính',
  shelf_locations: 'Vị trí kệ',
  administration_routes: 'Đường dùng',
  internal_use_types: 'Loại xuất nội bộ',
  branches: 'Chi nhánh',
  roles: 'Vai trò',
  price_books: 'Bảng giá',
  drugs: 'Danh mục thuốc CSDL Dược',
  system_setting: 'Cấu hình hệ thống',
}

/** `PENDING` đổi nghĩa theo loại: phiếu điều chuyển "Chờ gửi", hoá đơn "Chờ thanh toán". */
const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Nháp',
  CONFIRMED: 'Đã xác nhận',
  CANCELLED: 'Đã huỷ',
  PENDING: 'Chờ xử lý',
  IN_TRANSIT: 'Đang chuyển',
  RECEIVED: 'Đã nhận',
  COMPLETED: 'Hoàn tất',
  AVAILABLE: 'Khả dụng',
  QUARANTINE: 'Cách ly',
  RECALLED: 'Thu hồi',
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
}

const FIELD_LABELS: Record<string, string> = {
  minStockLevel: 'Ngưỡng tồn',
  totalAmount: 'Tổng tiền',
  paidAmount: 'Đã trả',
  paymentStatus: 'TT thanh toán',
  lines: 'Số dòng',
  name: 'Tên',
  code: 'Mã',
  phone: 'SĐT',
  status: 'Trạng thái',
  method: 'Hình thức TT',
  amount: 'Số tiền',
  lossValue: 'Giá trị hao hụt',
  type: 'Loại',
  channel: 'Kênh',
  toBranchId: 'Chi nhánh nhận',
  fromBranchId: 'Chi nhánh gửi',
  reason: 'Lý do',
  note: 'Ghi chú',
  // Đợt 4 (phiếu nhập / phiếu chi / điều chỉnh nợ NCC)
  receiverId: 'Người nhập',
  receivedAt: 'Ngày nhập',
  paymentMethod: 'Hình thức trả NCC',
  discountAmount: 'Giảm giá',
  supplierExpenseAmount: 'Chi phí trả NCC',
  otherExpenseAmount: 'Chi phí khác',
  source: 'Nguồn',
  supplierId: 'Nhà cung cấp',
  debtBefore: 'Nợ trước',
  debtAfter: 'Nợ sau',
  delta: 'Chênh lệch nợ',
  allocations: 'Phân bổ',
  description: 'Mô tả',
  // Audit v2.1: `metadata.changedFields` (chỉ tên trường, BE không lưu giá trị nhạy cảm).
  idNumber: 'Số CMND/CCCD',
  address: 'Địa chỉ',
  dateOfBirth: 'Ngày sinh',
  gender: 'Giới tính',
  email: 'Email',
  phoneNumber: 'SĐT',
  fullName: 'Họ tên',
  roleCode: 'Vai trò',
  permissionCodes: 'Danh sách quyền',
  branchId: 'Chi nhánh',
  refundAmount: 'Số tiền hoàn',
  refundMethod: 'Hình thức hoàn',
  ...BE_AUDIT_SYSTEM_SETTING_FIELD_LABELS,
}

/** Enum BE `AdjustmentType` (cùng nghĩa DEFAULT_ADJUSTMENT_REASON). */
const ADJUSTMENT_TYPE_LABELS: Record<string, string> = {
  STOCK_TAKE: 'Kiểm kê', DISPOSE: 'Xuất huỷ', RETURN_TO_SUPPLIER: 'Trả NCC', OTHER: 'Xuất nội bộ/khác',
}

/** Nhãn giá trị enum theo khoá; giá trị lạ giữ nguyên. */
const VALUE_LABELS: Record<string, Record<string, string>> = {
  method: { CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản', CARD: 'Thẻ' },
  refundMethod: { CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản', CARD: 'Thẻ' },
  paymentMethod: { CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản' },
  source: { MANUAL: 'Lập tay', RECEIPT: 'Tự sinh từ phiếu nhập' },
  paymentStatus: { UNPAID: 'Chưa thanh toán', PARTIAL: 'Thanh toán một phần', PAID: 'Đã thanh toán', REFUNDED: 'Đã hoàn tiền' },
  type: ADJUSTMENT_TYPE_LABELS,
}

/** Nhãn giá trị enum đã biết (method/paymentStatus/type); null nếu không có. */
export function beEnumValueLabel(key: string, v: unknown): string | null {
  if (key === 'sectionSplit.enabled' && typeof v === 'boolean') return v ? 'Bật' : 'Tắt'
  return typeof v === 'string' ? (VALUE_LABELS[key]?.[v] ?? null) : null
}

const MONEY_FIELDS = new Set([
  'totalAmount', 'paidAmount', 'amount', 'lossValue', 'discountAmount', 'supplierExpenseAmount', 'otherExpenseAmount',
  'debtBefore', 'debtAfter', 'delta', 'refundAmount',
])
/** Khoá tham chiếu (uuid): tóm tắt chỉ báo "đã chọn" thay vì in id. */
const REF_FIELDS = new Set(['receiverId', 'supplierId'])
const MAX_UPDATE_FIELDS = 3

type Rec = Record<string, unknown>
const asRec = (v: unknown): Rec | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : null)

/** Nhãn trạng thái tiếng Việt; lạ → nguyên chuỗi. `entityType` để phân biệt PENDING. */
export function beStatusLabel(status: unknown, entityType?: string): string {
  if (typeof status !== 'string') return status == null ? '-' : String(status)
  if (status === 'PENDING') {
    if (entityType === 'stock_transfers') return 'Chờ gửi'
    if (entityType === 'orders') return 'Chờ thanh toán'
  }
  return STATUS_LABELS[status] ?? status
}

export function beFieldLabel(key: string): string {
  return FIELD_LABELS[key] ?? key
}

const formatMoney = (n: number) => `${n.toLocaleString('vi-VN')} ₫`

/** Giá trị ngắn gọn cho tóm tắt (tiền có thể là chuỗi số: "42500"). */
function formatValue(key: string, v: unknown, entityType?: string): string {
  if (v == null) return '-'
  if (key === 'status') return beStatusLabel(v, entityType)
  if (REF_FIELDS.has(key)) return 'đã chọn'
  if (key === 'receivedAt' && typeof v === 'string') return formatVnDateTime(v, { seconds: true })
  const enumLabel = beEnumValueLabel(key, v)
  if (enumLabel) return enumLabel
  if (Array.isArray(v)) return `${v.length} dòng`
  if (MONEY_FIELDS.has(key)) {
    const n = Number(v)
    return Number.isFinite(n) ? formatMoney(n) : String(v)
  }
  if (typeof v === 'object') return '{…}'
  return String(v)
}

/** `code ?? name` từ after rồi before (R10). Rỗng khi không có. */
function pickCodeOrName(after: Rec | null, before: Rec | null): string {
  for (const src of [after, before]) {
    for (const k of ['code', 'name']) {
      const v = src?.[k]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
  }
  return ''
}

function summarizeCreate(after: Rec | null): string {
  const parts: string[] = []
  if (after) {
    if (Array.isArray(after.lines)) parts.push(`${after.lines.length} dòng`)
    if (after.totalAmount != null) parts.push(formatValue('totalAmount', after.totalAmount))
    if (after.amount != null) parts.push(formatValue('amount', after.amount))
    if (after.delta != null) parts.push(`${beFieldLabel('delta')}: ${formatValue('delta', after.delta)}`)
    if (typeof after.source === 'string') parts.push(formatValue('source', after.source))
    if (typeof after.type === 'string') parts.push(formatValue('type', after.type))
    if (after.minStockLevel != null) parts.push(`Ngưỡng ${String(after.minStockLevel)}`)
  }
  return parts.length ? `Tạo mới · ${parts.join(' · ')}` : 'Tạo mới'
}

function summarizeStatusChange(entityType: string, before: Rec | null, after: Rec | null): string {
  const b = before?.status
  const a = after?.status
  let s = a == null && b == null ? 'Đổi trạng thái' : `${beStatusLabel(b, entityType)} → ${beStatusLabel(a, entityType)}`
  const extras: string[] = []
  // Các trường bổ sung chỉ hiện khi có (mẫu thật thường chỉ có `status`).
  for (const k of ['method', 'amount', 'lossValue']) {
    if (after?.[k] != null) extras.push(`${beFieldLabel(k)}: ${formatValue(k, after[k])}`)
  }
  if (extras.length) s += ` (${extras.join(', ')})`
  if (after?.inheritedRecallBy != null) s += ' (kế thừa thu hồi)'
  return s
}

function summarizeUpdate(entityLabel: string, before: Rec | null, after: Rec | null): string {
  if (!before || !after) return `Cập nhật ${entityLabel}`.trim()
  const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])
  )
  if (changed.length === 0) return `Cập nhật ${entityLabel}`.trim()
  const shown = changed.slice(0, MAX_UPDATE_FIELDS).map(
    (k) => `${beFieldLabel(k)}: ${formatValue(k, before[k])} → ${formatValue(k, after[k])}`
  )
  const rest = changed.length - shown.length
  return shown.join('; ') + (rest > 0 ? ` (+${rest})` : '')
}

export interface DescribeBeAuditInput {
  action: string
  entityType: string
  entityId: string
  before: unknown
  after: unknown
  /** Audit v2.1: số tiền liên quan (chuỗi) — điều chỉnh kho đã chuyển `after.lossValue` sang đây. */
  amount?: string | null
  /** Audit v2.1: `{ changedFields: string[] }` khi BE chỉ ghi tên trường đổi (không có giá trị). */
  metadata?: unknown
}

/** `metadata.changedFields` → nhãn trường tiếng Việt; không có → []. */
export function beChangedFields(metadata: unknown): string[] {
  const fields = asRec(metadata)?.changedFields
  return Array.isArray(fields) ? fields.filter((f): f is string => typeof f === 'string').map(beFieldLabel) : []
}

/** BE 20/11: `metadata.onBehalfOf { userId, fullName }` = người lập đơn khi quản lý thao tác hộ; không có → null. */
export function beOnBehalfOf(metadata: unknown): { userId: string; fullName: string } | null {
  const o = asRec(asRec(metadata)?.onBehalfOf)
  if (!o || typeof o.userId !== 'string') return null
  return { userId: o.userId, fullName: typeof o.fullName === 'string' && o.fullName ? o.fullName : o.userId }
}

/** Đuôi tóm tắt từ trường mới v2.1: số tiền + tên trường đã đổi (chỉ tên, không giá trị). */
function v21Suffix(i: DescribeBeAuditInput, after: Rec | null): string {
  const parts: string[] = []
  // Dòng mới: tiền ở `amount`; dòng cũ còn `after.lossValue` thì summarize* đã in → tránh lặp.
  if (i.amount != null && after?.lossValue == null && after?.amount == null && after?.totalAmount == null) {
    parts.push(`Số tiền: ${formatValue('amount', i.amount)}`)
  }
  const changed = beChangedFields(i.metadata)
  if (changed.length) parts.push(`Đổi: ${changed.join(', ')}`)
  const behalf = beOnBehalfOf(i.metadata)
  if (behalf) parts.push(`Làm hộ đơn của ${behalf.fullName}`)
  return parts.length ? ` · ${parts.join(' · ')}` : ''
}

export function describeBeAudit(i: DescribeBeAuditInput): { entityLabel: string; summary: string } {
  const typeLabel = BE_AUDIT_ENTITY_LABELS[i.entityType] ?? i.entityType
  const before = asRec(i.before)
  const after = asRec(i.after)
  const codeOrName = pickCodeOrName(after, before)
  // Không có mã/tên → rỗng để cột hiện BeMissing id rút gọn (R10).
  const entityLabel = codeOrName ? `${typeLabel} ${codeOrName}` : ''
  try {
    const tail = v21Suffix(i, after)
    switch (i.action.toUpperCase()) {
      case 'CREATE': return { entityLabel, summary: summarizeCreate(after) + tail }
      case 'DELETE': return { entityLabel, summary: (codeOrName ? `Xoá ${codeOrName}` : 'Xoá') + tail }
      case 'STATUS_CHANGE':
        return { entityLabel, summary: summarizeStatusChange(i.entityType, before, after) + tail }
      case 'UPDATE': {
        // Chỉ đổi API key thì BE gửi `before: null`: coi như rỗng để tóm tắt vẫn nêu tên trường.
        const previous = i.entityType === 'system_setting' ? (before ?? {}) : before
        return { entityLabel, summary: summarizeUpdate(typeLabel, previous, after) + tail }
      }
      default: return { entityLabel, summary: `Cập nhật ${typeLabel}${tail}` }
    }
  } catch {
    return { entityLabel, summary: `Cập nhật ${typeLabel}` }
  }
}
