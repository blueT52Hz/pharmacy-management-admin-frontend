import { http, HttpResponse } from 'msw'
import {
  DQG_TX_STATUS_LABELS,
  type DqgStatusSummary,
} from '@/api/contract'
import { can, canAccessAllBranches, canAccessBranch, visibleBranchIds } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { countUnmappedDrugs } from '@/mocks/domain/dqg-mapping'
import {
  checkTransactionStatus,
  refreshStatus,
  sendTransaction,
  toTransactionDto,
  type TransitionResult,
} from '@/mocks/domain/dqg-transaction'
import { apiError } from '@/mocks/lib/crud-handlers'
import { paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { dqgConnectionHandlers } from './dqg-connection-handlers'
import { dqgMappingHandlers } from './dqg-mapping-handlers'
import { canReadDqg, canSendDqg, currentMode, DISABLED, FORBIDDEN_READ, FORBIDDEN_SEND } from './dqg-shared'

/**
 * `/api/integrations/dqg/*` — contract mà backend thật sẽ expose. Frontend chỉ
 * biết các đường dẫn này, KHÔNG BAO GIỜ gọi csdlduoc.com.vn.
 *
 * Xem mọi thứ: mọi vai đã đăng nhập (trong phạm vi chi nhánh được xem).
 * GHI (lưu ghép mã, gửi, tra trạng thái, đồng bộ danh mục): chỉ manager/owner.
 * `payloadSnapshot` chứa giá và thuốc kiểm soát: chỉ manager/owner, vai khác nhận undefined.
 */

/** Lỗi domain → HTTP. Lỗi dữ liệu của chính chứng từ là 422, lỗi trạng thái là 409. */
function failureResponse(f: Extract<TransitionResult, { ok: false }>) {
  const status =
    f.code === 'NOT_FOUND' ? 404
    : f.code === 'UNMAPPED_DRUGS' || f.code === 'INVALID_PAYLOAD' ? 422
    : 409
  return apiError(status, f.code, f.error, f.details)
}

/** Gửi / tra trạng thái: kiểm quyền ghi, chi nhánh, chế độ; chạy; ghi audit khi đổi. */
function runAction(
  request: Request,
  id: string,
  run: (txId: string) => TransitionResult,
  audit: boolean,
  perm: 'dqg:send' = 'dqg:send'
) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, perm)) return FORBIDDEN_SEND()

  const rec = store.dqgTransactions.find((t) => t.id === id)
  if (!rec) return apiError(404, 'NOT_FOUND', 'Không tìm thấy bản ghi liên thông')
  if (!canAccessBranch(auth.session, rec.branchId)) {
    return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
  }
  if (currentMode() === 'disabled') return DISABLED()

  const before = rec.status
  const result = run(id)
  if (!result.ok) return failureResponse(result)

  if (audit) {
    recordAudit({
      actor: auth.user,
      action: 'status_change',
      entityType: 'dqg_transaction',
      entityId: rec.id,
      entityLabel: `Liên thông ${rec.docCode}`,
      summary: `${DQG_TX_STATUS_LABELS[before]} → ${DQG_TX_STATUS_LABELS[rec.status]}`,
      branchId: rec.branchId,
    })
  }
  return HttpResponse.json(toTransactionDto(rec, true))
}

export const dqgHandlers = [
  ...dqgMappingHandlers,
  ...dqgConnectionHandlers,
  http.get('/api/integrations/dqg/status', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))
    const visible = store.dqgTransactions.filter((t) => allowed.includes(t.branchId))
    visible.forEach((t) => refreshStatus(t))

    const summary: DqgStatusSummary = {
      mode: currentMode(),
      unmappedDrugCount: countUnmappedDrugs(),
      // "Cần chú ý": chưa gửi hoặc đang chờ DQG xử lý.
      pendingCount: visible.filter((t) =>
        ['not_sent', 'accepted', 'processing'].includes(t.status)
      ).length,
      rejectedCount: visible.filter((t) => t.status === 'rejected').length,
      masterDataSyncedAt: store.dqgMasterDataSyncedAt,
    }
    return HttpResponse.json(summary)
  }),

  http.get('/api/integrations/dqg/transactions', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const docType = url.searchParams.get('docType')
    const docId = url.searchParams.get('docId')
    const branchId = url.searchParams.get('branchId')
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20))
    const search = url.searchParams.get('search')?.trim().toLowerCase()

    if (branchId && !canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))

    const matched = store.dqgTransactions
      .filter((t) => (branchId ? t.branchId === branchId : allowed.includes(t.branchId)))
      .filter((t) => !docType || t.docType === docType)
      .filter((t) => !docId || t.docId === docId)
      .filter((t) => !search || t.docCode.toLowerCase().includes(search) || (t.transactionId ?? '').toLowerCase().includes(search))
    // Trạng thái đổi theo thời gian: làm mới trước khi lọc theo `status`.
    matched.forEach((t) => refreshStatus(t))

    const includePayload = canAccessAllBranches(auth.session)
    const sorted = matched
      .filter((t) => !status || t.status === status)
      .reverse() // mới tạo trước
      .map((t) => toTransactionDto(t, includePayload))
    const p = paginate(sorted, page, limit)
    return HttpResponse.json({
      hits: p.items,
      total: p.total,
      page: p.page,
      totalPages: Math.ceil(p.total / limit),
      limit,
    })
  }),

  // Làm mới: mock không có sổ kho thật để quét nên không tạo gì.
  http.post('/api/integrations/dqg/transactions/scan', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canReadDqg(auth.session)) return FORBIDDEN_READ()
    return HttpResponse.json({ created: 0 })
  }),

  // Gửi hàng loạt: có `ids` = các phiếu đó; không = mọi phiếu `not_sent` của chi nhánh (hoặc mọi chi nhánh được xem).
  http.post('/api/integrations/dqg/transactions/send', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canSendDqg(auth.session)) return FORBIDDEN_SEND()
    if (currentMode() === 'disabled') return DISABLED()
    const body = (await request.json().catch(() => ({}))) as { ids?: string[]; branchId?: string }
    if (body.branchId && !canAccessBranch(auth.session, body.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    }
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))
    const targets = body.ids
      ? store.dqgTransactions.filter((t) => body.ids!.includes(t.id) && allowed.includes(t.branchId))
      : store.dqgTransactions.filter(
          (t) => t.status === 'not_sent' && (body.branchId ? t.branchId === body.branchId : allowed.includes(t.branchId))
        )
    let sent = 0
    const skipped: { id: string; docCode: string; reason: string }[] = []
    const results: unknown[] = []
    for (const t of targets) {
      const r = sendTransaction(t.id)
      if (r.ok) {
        sent += 1
        results.push({ id: t.id, status: t.status })
      } else {
        skipped.push({ id: t.id, docCode: t.docCode, reason: r.error })
      }
    }
    return HttpResponse.json({ sent, skipped, results })
  }),

  // Kiểm tra hàng loạt: chỉ phiếu đang chờ (accepted/processing).
  http.post('/api/integrations/dqg/transactions/check', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canSendDqg(auth.session)) return FORBIDDEN_SEND()
    if (currentMode() === 'disabled') return DISABLED()
    const body = (await request.json().catch(() => ({}))) as { ids?: string[]; branchId?: string }
    if (body.branchId && !canAccessBranch(auth.session, body.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    }
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))
    const targets = store.dqgTransactions.filter(
      (t) =>
        allowed.includes(t.branchId) &&
        (t.status === 'accepted' || t.status === 'processing') &&
        (body.ids ? body.ids.includes(t.id) : !body.branchId || t.branchId === body.branchId)
    )
    const results = targets.map((t) => {
      checkTransactionStatus(t.id)
      return { id: t.id, status: t.status }
    })
    return HttpResponse.json({ checked: results.length, results })
  }),

  http.get('/api/integrations/dqg/transactions/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const rec = store.dqgTransactions.find((t) => t.id === params.id)
    if (!rec) return apiError(404, 'NOT_FOUND', 'Không tìm thấy bản ghi liên thông')
    if (!canAccessBranch(auth.session, rec.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    refreshStatus(rec)
    return HttpResponse.json(toTransactionDto(rec, canAccessAllBranches(auth.session)))
  }),

  http.post('/api/integrations/dqg/transactions/:id/send', ({ request, params }) =>
    runAction(request, String(params.id), (id) => sendTransaction(id), true)
  ),

  http.post('/api/integrations/dqg/transactions/:id/check', ({ request, params }) =>
    runAction(request, String(params.id), (id) => checkTransactionStatus(id), false)
  ),
]
