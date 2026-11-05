import { http, HttpResponse } from 'msw'
import { can } from '@/lib/authz'
import {
  buildExpiringLots,
  buildInventoryReport,
  buildSalesReport,
  eachDay,
} from '@/mocks/domain/report'
import { apiError } from '@/mocks/lib/crud-handlers'
import {
  REPORT_FORBIDDEN,
  csvParam,
  resolveBranchScope,
} from '@/mocks/lib/report-scope'
import { requireAuth } from './auth'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
/** Chặn khoảng quá dài để mock không phải dựng hàng nghìn ngày. */
const MAX_RANGE_DAYS = 366

/** Doanh thu — tắt khi domain `report` thật (Đợt 3 BE: `GET /reports/sales`). */
export const reportHandlers = [
  http.get('/api/reports/sales', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'report:read')) return REPORT_FORBIDDEN()

    const url = new URL(request.url)
    const from = url.searchParams.get('from') ?? ''
    const to = url.searchParams.get('to') ?? ''
    if (!ISO_DATE.test(from) || !ISO_DATE.test(to) || from > to) {
      return apiError(400, 'VALIDATION_ERROR', 'Khoảng ngày không hợp lệ')
    }
    if (eachDay(from, to).length > MAX_RANGE_DAYS) {
      return apiError(400, 'RANGE_TOO_LARGE', `Khoảng ngày tối đa ${MAX_RANGE_DAYS} ngày`)
    }

    const scope = resolveBranchScope(auth.session, csvParam(url, 'branchIds'))
    if (scope instanceof Response) return scope
    return HttpResponse.json(buildSalesReport({ from, to }, scope))
  }),
]

/**
 * Tab Tồn kho — LUÔN mock (BE chưa có `/reports/inventory`), kể cả khi domain `report` thật. Tách khỏi
 * `reportHandlers` để bật doanh thu BE không làm tab này mất dữ liệu.
 */
export const inventoryReportHandlers = [
  http.get('/api/reports/inventory', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'report:read')) return REPORT_FORBIDDEN()

    const scope = resolveBranchScope(auth.session, csvParam(new URL(request.url), 'branchIds'))
    if (scope instanceof Response) return scope
    return HttpResponse.json(buildInventoryReport(scope))
  }),
]

/** Tách domain `report-stock`: Cận hạn mock tắt khi domain này thật (đợt 8), sales/inventory vẫn mock. */
export const reportStockHandlers = [
  http.get('/api/reports/expiring', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'report:read')) return REPORT_FORBIDDEN()

    const url = new URL(request.url)
    const days = Number(url.searchParams.get('days') ?? 90)
    if (!Number.isFinite(days) || days < 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Ngưỡng ngày không hợp lệ')
    }

    const scope = resolveBranchScope(auth.session, csvParam(url, 'branchIds'))
    if (scope instanceof Response) return scope
    return HttpResponse.json(buildExpiringLots(scope, days))
  }),
]
