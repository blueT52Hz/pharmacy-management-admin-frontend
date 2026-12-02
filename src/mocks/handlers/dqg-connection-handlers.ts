import { http, HttpResponse } from 'msw'
import {
  connectDqgBranchSchema,
  DQG_CONNECTION_TYPE_LABELS,
  testDqgChainLoginSchema,
  updateDqgChainAccountSchema,
  type DqgConnectionList,
  type Session,
} from '@/api/contract'
import { can, canAccessAllBranches, canAccessBranch, visibleBranchIds } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import {
  chainAccountDto,
  connectBranch,
  deleteChainAccount,
  disconnectBranch,
  testChainLogin,
  toConnectionDto,
  updateChainAccount,
} from '@/mocks/domain/dqg-connection'
import { countUnmappedDrugs } from '@/mocks/domain/dqg-mapping'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { currentMode, DISABLED } from './dqg-shared'

/**
 * Kết nối tài khoản CSDL Dược theo chi nhánh. Xem: `dqg:read`. Ghi (nhập tài khoản chuỗi, kiểm tra
 * đăng nhập, kết nối, huỷ): chỉ SUPER_ADMIN (+ quyền với chi nhánh). Audit KHÔNG chứa mật khẩu.
 */

const BASE = '/api/integrations/dqg/connections'

const FORBIDDEN_MANAGE = () =>
  apiError(403, 'PERMISSION_DENIED', 'Chỉ Quản trị toàn hệ thống được thao tác tài khoản và kết nối CSDL Dược')

/** Đăng nhập + SUPER_ADMIN + chế độ không tắt. */
function guardWrite(request: Request) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!auth.session.isSuperAdmin) return FORBIDDEN_MANAGE()
  if (currentMode() === 'disabled') return DISABLED()
  return auth
}

function guardBranch(session: Session, branchId: string) {
  if (!store.branches.some((b) => b.id === branchId)) {
    return apiError(404, 'NOT_FOUND', 'Không tìm thấy chi nhánh')
  }
  if (!canAccessBranch(session, branchId)) {
    return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
  }
  return null
}

const branchNameOf = (id: string) => store.branches.find((b) => b.id === id)?.name ?? id

export const dqgConnectionHandlers = [
  http.get(BASE, ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'dqg:read')) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem kết nối CSDL Dược')
    }

    const unmapped = countUnmappedDrugs()
    const active = store.branches.filter((b) => b.status === 'ACTIVE' && !b.deletedAt).map((b) => b.id)
    const body: DqgConnectionList = {
      items: visibleBranchIds(auth.session, active).map((id) => toConnectionDto(id, unmapped)),
      // Tài khoản chuỗi chỉ trả cho phạm vi toàn chuỗi (vai trò chi nhánh không thấy), tên đầy đủ chỉ SUPER_ADMIN.
      chainAccount: canAccessAllBranches(auth.session) ? chainAccountDto(auth.session.isSuperAdmin) : undefined,
      unmappedDrugCount: unmapped,
      canManage: auth.session.isSuperAdmin,
    }
    return HttpResponse.json(body)
  }),

  // Khai báo TRƯỚC `/:branchId` cho dễ đọc (khác method nên không đè nhau).
  http.put(`${BASE}/chain-account`, async ({ request }) => {
    const auth = guardWrite(request)
    if (auth instanceof Response) return auth
    const parsed = updateDqgChainAccountSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const r = updateChainAccount(parsed.data.username, parsed.data.password, parsed.data.mode)
    if (!r.ok) return apiError(r.status, r.code, r.error)

    recordAudit({
      actor: auth.user, action: 'update', entityType: 'dqg_connection',
      entityId: 'chain-account', entityLabel: 'Tài khoản cơ sở chính CSDL Dược',
      summary: 'Nhập / thay đổi tài khoản cơ sở chính',
    })
    return HttpResponse.json(chainAccountDto(true))
  }),

  http.delete(`${BASE}/chain-account`, ({ request }) => {
    const auth = guardWrite(request)
    if (auth instanceof Response) return auth
    const r = deleteChainAccount()
    if (!r.ok) return apiError(r.status, r.code, r.error)
    recordAudit({
      actor: auth.user, action: 'delete', entityType: 'dqg_connection',
      entityId: 'chain-account', entityLabel: 'Tài khoản cơ sở chính CSDL Dược',
      summary: 'Xoá tài khoản cơ sở chính',
    })
    return new HttpResponse(null, { status: 200 })
  }),

  http.post(`${BASE}/chain-account/test`, async ({ request }) => {
    const auth = guardWrite(request)
    if (auth instanceof Response) return auth
    const parsed = testDqgChainLoginSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const r = testChainLogin(parsed.data.username, parsed.data.password)
    if (!r.ok) return apiError(r.status, r.code, r.error)
    return HttpResponse.json({ ok: true })
  }),

  http.post(`${BASE}/:branchId`, async ({ request, params }) => {
    const auth = guardWrite(request)
    if (auth instanceof Response) return auth
    const branchId = String(params.branchId)
    const denied = guardBranch(auth.session, branchId)
    if (denied) return denied

    const parsed = connectDqgBranchSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const r = connectBranch(branchId, parsed.data)
    if (!r.ok) return apiError(r.status, r.code, r.error)

    recordAudit({
      actor: auth.user,
      action: r.isNew ? 'create' : 'update',
      entityType: 'dqg_connection',
      entityId: branchId,
      entityLabel: `Kết nối CSDL Dược · ${branchNameOf(branchId)}`,
      summary: r.isNew
        ? `Kết nối (${DQG_CONNECTION_TYPE_LABELS[parsed.data.connectionType]})`
        : 'Sửa thiết lập kết nối',
      branchId,
    })
    return HttpResponse.json(r.result)
  }),

  http.delete(`${BASE}/:branchId`, ({ request, params }) => {
    const auth = guardWrite(request)
    if (auth instanceof Response) return auth
    const branchId = String(params.branchId)
    const denied = guardBranch(auth.session, branchId)
    if (denied) return denied

    if (!disconnectBranch(branchId)) {
      return apiError(409, 'NOT_CONNECTED', 'Chi nhánh chưa kết nối CSDL Dược')
    }
    recordAudit({
      actor: auth.user, action: 'delete', entityType: 'dqg_connection',
      entityId: branchId, entityLabel: `Kết nối CSDL Dược · ${branchNameOf(branchId)}`,
      summary: 'Huỷ kết nối', branchId,
    })
    return new HttpResponse(null, { status: 204 })
  }),
]
