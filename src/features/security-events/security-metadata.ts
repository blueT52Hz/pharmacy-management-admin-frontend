import { USER_STATUS_LABELS } from '@/api/contract/user'

/**
 * Định dạng `metadata` của sự kiện bảo mật (BE `security.record(...)`) thành câu tiếng Việt ngắn cho cột "Chi tiết".
 * Khoá BE đang ghi (2026-12-02):
 * - `AUTH.SESSION_REVOKED_BY_USER`: `revokedSessionId`, `device`, `ip` (dữ liệu cũ chỉ có `revokedSessionId`)
 * - `AUTH.SESSION_LIMIT_EXCEEDED`: `limit`, `revokedCount`
 * - `AUTH.BRUTE_FORCE_SUSPECTED`: `count`, `windowMinutes`
 * - `AUTH.LOGIN_FAILED_BURST`: `count`, `windowStart` (ISO)
 * - `AUTH.SESSIONS_REVOKED_BY_ADMIN`: `trigger`, `status` (khi đổi trạng thái), `revokedBy` (id người thực hiện)
 * Không bao giờ in mã định danh trần (khoá kết thúc `Id`/`By`, hoặc giá trị dạng UUID): đưa vào `title` để truy vết.
 */
export interface SecurityMetadataView {
  /** Chuỗi hiển thị; rỗng nếu không có gì để hiện. */
  text: string
  /** Tooltip chứa mã định danh (UUID) đã ẩn khỏi `text`, nếu có. */
  title?: string
}

const KEY_LABELS: Record<string, string> = {
  count: 'Số lần sai',
  windowMinutes: 'Trong vòng',
  windowStart: 'Bắt đầu từ',
  trigger: 'Lý do',
  status: 'Trạng thái mới',
  limit: 'Giới hạn thiết bị',
  revokedCount: 'Số phiên đã đăng xuất',
  device: 'Thiết bị',
  ip: 'IP',
}

/** Nhãn cho các khoá mã định danh — chỉ dùng trong tooltip. */
const ID_LABELS: Record<string, string> = {
  revokedSessionId: 'Mã phiên bị đăng xuất',
  revokedBy: 'Mã người thực hiện',
}

export const SESSION_REVOKE_TRIGGER_LABELS: Record<string, string> = {
  STATUS_CHANGE: 'Đổi trạng thái tài khoản',
  PASSWORD_RESET: 'Đặt lại mật khẩu',
  DELETE: 'Xoá tài khoản',
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const isIdentifier = (key: string, value: unknown) =>
  /(Id|By)$/.test(key) || (typeof value === 'string' && UUID_RE.test(value))

export const formatMetadataDateTime = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
}

const present = (v: unknown) => v != null && v !== ''
const raw = (v: unknown) =>
  typeof v === 'object' ? JSON.stringify(v) : String(v)

function formatValue(key: string, value: unknown): string {
  switch (key) {
    case 'trigger':
      return SESSION_REVOKE_TRIGGER_LABELS[String(value)] ?? raw(value)
    case 'status':
      return (
        USER_STATUS_LABELS[String(value) as keyof typeof USER_STATUS_LABELS] ??
        raw(value)
      )
    case 'windowMinutes':
      return `${raw(value)} phút`
    case 'windowStart':
      return typeof value === 'string'
        ? formatMetadataDateTime(value)
        : raw(value)
    default:
      return raw(value)
  }
}

function idTitle(m: Record<string, unknown>): string | undefined {
  const lines = Object.entries(m)
    .filter(([k, v]) => present(v) && isIdentifier(k, v))
    .map(([k, v]) => `${ID_LABELS[k] ?? k}: ${raw(v)}`)
  return lines.length ? lines.join('\n') : undefined
}

/** Các khoá còn lại: "nhãn: giá trị"; khoá lạ giữ nguyên "khoá: giá trị"; mã định danh bị ẩn. */
function genericText(m: Record<string, unknown>): string {
  return Object.entries(m)
    .filter(([k, v]) => present(v) && !isIdentifier(k, v))
    .map(([k, v]) => `${KEY_LABELS[k] ?? k}: ${formatValue(k, v)}`)
    .join(' · ')
}

export function formatSecurityMetadata(
  type: string,
  metadata: unknown
): SecurityMetadataView {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata))
    return { text: '' }
  const m = metadata as Record<string, unknown>
  const title = idTitle(m)

  if (type === 'AUTH.SESSION_REVOKED_BY_USER') {
    const { device, ip, ...rest } = m
    let text = present(device)
      ? `Đăng xuất thiết bị: ${raw(device)}${present(ip) ? ` (IP ${raw(ip)})` : ''}`
      : present(ip)
        ? `Đăng xuất thiết bị có IP ${raw(ip)}`
        : 'Đăng xuất một thiết bị khác'
    const extra = genericText(rest)
    if (extra) text += ` · ${extra}`
    return { text, title }
  }

  if (
    type === 'AUTH.SESSION_LIMIT_EXCEEDED' &&
    present(m.limit) &&
    present(m.revokedCount)
  ) {
    const { limit, revokedCount, ...rest } = m
    const extra = genericText(rest)
    const text = `Vượt giới hạn ${raw(limit)} thiết bị · đã đăng xuất ${raw(revokedCount)} phiên`
    return { text: extra ? `${text} · ${extra}` : text, title }
  }

  if (
    type === 'AUTH.BRUTE_FORCE_SUSPECTED' &&
    present(m.count) &&
    present(m.windowMinutes)
  ) {
    const { count, windowMinutes, ...rest } = m
    const extra = genericText(rest)
    const text = `Sai mật khẩu ${raw(count)} lần trong ${raw(windowMinutes)} phút`
    return { text: extra ? `${text} · ${extra}` : text, title }
  }

  return { text: genericText(m), title }
}
