import { http, HttpResponse } from 'msw'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText, paginate } from '@/mocks/lib/paginate'
import {
  REPORT_FORBIDDEN,
  csvParam,
  resolveBranchScope,
} from '@/mocks/lib/report-scope'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

export const auditLogHandlers = [
  http.get('/api/audit-logs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'audit_log:view')) return REPORT_FORBIDDEN()

    const url = new URL(request.url)
    const q = url.searchParams.get('q') ?? ''
    const entityType = url.searchParams.get('entityType')
    const action = url.searchParams.get('action')
    const actorId = url.searchParams.get('actorId')
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 20)
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1) {
      return apiError(400, 'VALIDATION_ERROR', 'Tham số phân trang không hợp lệ')
    }

    // Lọc chi nhánh ở server, cùng quy tắc với báo cáo (giao với allowed).
    const requested = csvParam(url, 'branchIds')
    const scope = resolveBranchScope(auth.session, requested)
    if (scope instanceof Response) return scope
    // Bản ghi danh mục (thuốc, nhà cung cấp...) không gắn chi nhánh = dữ liệu
    // toàn hệ thống: chỉ hiện khi người dùng không chủ động lọc theo chi nhánh.
    const includeGlobal = requested.length === 0

    const items = store.auditLogs
      .filter((a) => {
        if (a.branchId ? !scope.includes(a.branchId) : !includeGlobal) return false
        if (entityType && a.entityType !== entityType) return false
        if (action && a.action !== action) return false
        if (actorId && a.actorId !== actorId) return false
        if (
          q &&
          !(
            matchesText(a.entityLabel, q) ||
            matchesText(a.summary, q) ||
            matchesText(a.actorName, q)
          )
        ) {
          return false
        }
        return true
      })
      // Mới nhất trước; id tăng dần theo thời gian nên dùng làm tie-break.
      .sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id))

    return HttpResponse.json(paginate(items, page, pageSize))
  }),
]
