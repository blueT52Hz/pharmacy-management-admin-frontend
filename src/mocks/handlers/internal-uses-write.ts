import { http, HttpResponse } from 'msw'
import {
  createInternalUseSchema,
  updateInternalUseSchema,
  INTERNAL_USE_STATUS_LABELS,
  type InternalUse,
  type User,
} from '@/api/contract'
import { canAccessBranch } from '@/lib/authz'
import { canCompleteInternalUse, canCreateInternalUse } from '@/lib/internal-use-permissions'
import { recordAudit } from '@/mocks/domain/audit'
import { enqueueInternalUse } from '@/mocks/domain/dqg-internal-use-draft'
import {
  buildInternalUseLines,
  cancelInternalUse,
  completeInternalUse,
  validateInternalUseRefs,
  type InternalUseFail,
} from '@/mocks/domain/internal-use'
import { toInternalUseDetail } from '@/mocks/domain/internal-use-view'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let docSeq = 20000

/** Mã XNB + ngày + số thứ tự trong ngày, ví dụ XNB20261013-001. */
function nextCode(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const prefix = `XNB${ymd}-`
  const maxSeq = store.internalUses
    .filter((x) => x.code.startsWith(prefix))
    .reduce((m, x) => Math.max(m, Number(x.code.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

const audit = (actor: User, d: InternalUse, summary: string) =>
  recordAudit({
    actor, action: 'status_change', entityType: 'internal_use', entityId: d.id,
    entityLabel: `Phiếu xuất dùng nội bộ ${d.code}`, summary, branchId: d.branchId,
  })

const CONFLICT = new Set(['INVALID_STATUS', 'DQG_ALREADY_SENT', 'INSUFFICIENT_STOCK'])
const fail = (r: InternalUseFail) => apiError(CONFLICT.has(r.code) ? 409 : 400, r.code, r.error, r.details)
const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu xuất dùng nội bộ')
const NOT_DRAFT = () => apiError(409, 'INVALID_STATUS', 'Phiếu đã hoàn thành hoặc đã huỷ, không sửa được nữa')
const codeTaken = (code: string, exceptId?: string) =>
  store.internalUses.some((x) => x.id !== exceptId && x.code.toLowerCase() === code.toLowerCase())
const DUPLICATE_CODE = (code: string) => apiError(409, 'DUPLICATE_CODE', `Mã phiếu ${code} đã tồn tại`)
const find = (id: unknown) => store.internalUses.find((x) => x.id === id)

export const internalUseWriteHandlers = [
  // Lưu tạm lần đầu: kiểm lô + tồn, CHƯA trừ tồn.
  http.post('/api/internal-uses', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = createInternalUseSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (!canCreateInternalUse(auth.session, input)) return FORBIDDEN('Bạn không có quyền tạo phiếu xuất dùng nội bộ')
    if (!store.branches.some((b) => b.id === input.branchId)) return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
    if (input.code && codeTaken(input.code)) return DUPLICATE_CODE(input.code)
    const refErr = validateInternalUseRefs(input)
    if (refErr) return fail(refErr)

    const id = `iu-${++docSeq}`
    const built = buildInternalUseLines(id, input.branchId, input.lines)
    if ('code' in built) return fail(built)
    const doc: InternalUse = {
      id, code: input.code || nextCode(), branchId: input.branchId, usedAt: input.usedAt, status: 'draft',
      typeId: input.typeId, issuerId: input.issuerId, receiverId: input.receiverId,
      note: input.note?.trim() || undefined, createdBy: auth.user.id, createdAt: new Date().toISOString(),
    }
    store.internalUses.push(doc)
    store.internalUseLines.push(...built.lines)
    audit(auth.user, doc, 'Tạo phiếu tạm')
    return HttpResponse.json(toInternalUseDetail(doc), { status: 201 })
  }),

  // Lưu tạm các lần sau: thay toàn bộ header + dòng. Kiểm hết rồi mới ghi.
  http.put('/api/internal-uses/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canCreateInternalUse(auth.session, doc)) return FORBIDDEN('Bạn không có quyền sửa phiếu này')
    if (doc.status !== 'draft') return NOT_DRAFT()
    const parsed = updateInternalUseSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (input.code && codeTaken(input.code, doc.id)) return DUPLICATE_CODE(input.code)
    const refErr = validateInternalUseRefs(input)
    if (refErr) return fail(refErr)
    const built = buildInternalUseLines(doc.id, doc.branchId, input.lines)
    if ('code' in built) return fail(built)

    store.internalUseLines = [...store.internalUseLines.filter((l) => l.internalUseId !== doc.id), ...built.lines]
    // Xoá trắng ô mã = giữ mã hiện tại.
    if (input.code) doc.code = input.code
    doc.usedAt = input.usedAt
    doc.typeId = input.typeId
    doc.issuerId = input.issuerId
    doc.receiverId = input.receiverId
    doc.note = input.note?.trim() || undefined
    return HttpResponse.json(toInternalUseDetail(doc))
  }),

  // Hoàn thành: trừ tồn + chụp giá vốn + xếp hàng đợi DQG ('Đang chờ gửi', KHÔNG tự gửi).
  http.post('/api/internal-uses/:id/complete', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canCompleteInternalUse(auth.session, doc)) return FORBIDDEN('Bạn không có quyền hoàn thành phiếu xuất dùng nội bộ')
    const r = completeInternalUse(doc, auth.user.id)
    if (!('ok' in r)) return fail(r)
    audit(auth.user, doc, `${INTERNAL_USE_STATUS_LABELS.draft} → ${INTERNAL_USE_STATUS_LABELS.completed}`)
    enqueueInternalUse(doc.id)
    return HttpResponse.json(toInternalUseDetail(doc))
  }),

  // Huỷ phiếu tạm cần quyền tạo; huỷ phiếu Hoàn thành (hoàn tồn) cần quyền hoàn thành.
  http.post('/api/internal-uses/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    const allowed = doc.status === 'completed'
      ? canCompleteInternalUse(auth.session, doc)
      : canCreateInternalUse(auth.session, doc)
    if (!allowed) return FORBIDDEN('Bạn không có quyền huỷ phiếu này')
    const r = cancelInternalUse(doc, auth.user.id)
    if (!('ok' in r)) return fail(r)
    audit(auth.user, doc, `${INTERNAL_USE_STATUS_LABELS[r.from]} → ${INTERNAL_USE_STATUS_LABELS.cancelled}`)
    return HttpResponse.json(toInternalUseDetail(doc))
  }),

  http.post('/api/internal-uses/:id/favourite', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canAccessBranch(auth.session, doc.branchId)) return FORBIDDEN('Bạn không có quyền với phiếu này')
    doc.isFavourite = !doc.isFavourite
    return HttpResponse.json({ isFavourite: doc.isFavourite })
  }),
]
