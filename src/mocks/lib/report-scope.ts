import type { Session } from '@/api/contract'
import { visibleBranchIds } from '@/lib/authz'
import { store } from '@/mocks/store'
import { apiError } from './crud-handlers'

export const REPORT_FORBIDDEN = () =>
  apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem báo cáo và nhật ký')

/** Đọc mảng dạng "a,b,c" từ query string (khớp cách client nối ở hooks). */
export function csvParam(url: URL, key: string): string[] {
  const raw = url.searchParams.get(key)
  return raw ? raw.split(',').filter(Boolean) : []
}

/**
 * Phạm vi chi nhánh được phép, tính Ở SERVER — không tin branchIds client gửi.
 * allowed = chi nhánh user thực sự được xem. Client gửi branchIds thì GIAO với
 * allowed; không gửi thì dùng cả allowed. Giao ra rỗng → 403.
 * Nhờ vậy manager gửi branchIds=b3 (ngoài quyền) không nhận được dữ liệu b3.
 */
export function resolveBranchScope(s: Session, requested: string[]): string[] | Response {
  const allowed = visibleBranchIds(s, store.branches.map((b) => b.id))
  const scope = requested.length > 0 ? requested.filter((id) => allowed.includes(id)) : allowed
  if (scope.length === 0) {
    return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem dữ liệu của chi nhánh đã chọn')
  }
  return scope
}
