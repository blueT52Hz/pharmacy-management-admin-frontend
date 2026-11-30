import { http, HttpResponse } from 'msw'
import {
  createDisposalSchema,
  updateDisposalSchema,
  DISPOSAL_STATUS_LABELS,
  type Disposal,
  type User,
} from '@/api/contract'
import { canAccessBranch } from '@/lib/authz'
import { canCompleteDisposal, canCreateDisposal } from '@/lib/disposal-permissions'
import { recordAudit } from '@/mocks/domain/audit'
import {
  buildDisposalLines,
  cancelDisposal,
  completeDisposal,
  validateDisposalRefs,
  type DisposalFail,
} from '@/mocks/domain/disposal'
import { toDisposalDetail } from '@/mocks/domain/disposal-view'
import { enqueueDisposal } from '@/mocks/domain/dqg-disposal-draft'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let docSeq = 30000

/** Mã XH + ngày + số thứ tự trong ngày, ví dụ XH20261013-001. */
function nextCode(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const prefix = `XH${ymd}-`
  const maxSeq = store.disposals
    .filter((x) => x.code.startsWith(prefix))
    .reduce((m, x) => Math.max(m, Number(x.code.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

const audit = (actor: User, d: Disposal, summary: string) =>
  recordAudit({
    actor, action: 'status_change', entityType: 'disposal', entityId: d.id,
    entityLabel: `Phiếu xuất huỷ ${d.code}`, summary, branchId: d.branchId,
  })

const CONFLICT = new Set(['INVALID_STATUS', 'DQG_ALREADY_SENT', 'INSUFFICIENT_STOCK'])
const fail = (r: DisposalFail) => apiError(CONFLICT.has(r.code) ? 409 : 400, r.code, r.error, r.details)
const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu xuất huỷ')
const NOT_DRAFT = () => apiError(409, 'INVALID_STATUS', 'Phiếu đã hoàn thành hoặc đã huỷ, không sửa được nữa')
const codeTaken = (code: string, exceptId?: string) =>
  store.disposals.some((x) => x.id !== exceptId && x.code.toLowerCase() === code.toLowerCase())
const DUPLICATE_CODE = (code: string) => apiError(409, 'DUPLICATE_CODE', `Mã phiếu ${code} đã tồn tại`)
const find = (id: unknown) => store.disposals.find((x) => x.id === id)

/** Chỉ giữ ghi chú hàng không rỗng của thuốc còn trong phiếu; không còn gì → undefined. */
function cleanItemNotes(notes: Record<string, string> | undefined, lines: { drugId: string }[]) {
  const drugIds = new Set(lines.map((l) => l.drugId))
  const kept = Object.entries(notes ?? {}).filter(([drugId, v]) => drugIds.has(drugId) && v.trim())
  return kept.length ? Object.fromEntries(kept.map(([k, v]) => [k, v.trim()])) : undefined
}

export const disposalWriteHandlers = [
  // Lưu tạm lần đầu: kiểm lô + tồn, CHƯA trừ tồn.
  http.post('/api/disposals', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = createDisposalSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (!canCreateDisposal(auth.session, input)) return FORBIDDEN('Bạn không có quyền tạo phiếu xuất huỷ')
    if (!store.branches.some((b) => b.id === input.branchId)) return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
    if (input.code && codeTaken(input.code)) return DUPLICATE_CODE(input.code)
    const refErr = validateDisposalRefs(input)
    if (refErr) return fail(refErr)

    const id = `dp-${++docSeq}`
    const built = buildDisposalLines(id, input.branchId, input.lines)
    if ('code' in built) return fail(built)
    const doc: Disposal = {
      id, code: input.code || nextCode(), branchId: input.branchId, disposedAt: input.disposedAt, status: 'draft',
      issuerId: input.issuerId, itemNotes: cleanItemNotes(input.itemNotes, built.lines),
      note: input.note?.trim() || undefined, createdBy: auth.user.id, createdAt: new Date().toISOString(),
    }
    store.disposals.push(doc)
    store.disposalLines.push(...built.lines)
    audit(auth.user, doc, 'Tạo phiếu tạm')
    return HttpResponse.json(toDisposalDetail(doc), { status: 201 })
  }),

  // Lưu tạm các lần sau: thay toàn bộ header + dòng. Kiểm hết rồi mới ghi.
  http.put('/api/disposals/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canCreateDisposal(auth.session, doc)) return FORBIDDEN('Bạn không có quyền sửa phiếu này')
    if (doc.status !== 'draft') return NOT_DRAFT()
    const parsed = updateDisposalSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (input.code && codeTaken(input.code, doc.id)) return DUPLICATE_CODE(input.code)
    const refErr = validateDisposalRefs(input)
    if (refErr) return fail(refErr)
    const built = buildDisposalLines(doc.id, doc.branchId, input.lines)
    if ('code' in built) return fail(built)

    store.disposalLines = [...store.disposalLines.filter((l) => l.disposalId !== doc.id), ...built.lines]
    // Xoá trắng ô mã = giữ mã hiện tại.
    if (input.code) doc.code = input.code
    doc.disposedAt = input.disposedAt
    doc.issuerId = input.issuerId
    doc.note = input.note?.trim() || undefined
    doc.itemNotes = cleanItemNotes(input.itemNotes, built.lines)
    return HttpResponse.json(toDisposalDetail(doc))
  }),

  // Hoàn thành: trừ tồn + chụp giá vốn + xếp hàng đợi DQG ('Đang chờ gửi', KHÔNG tự gửi).
  http.post('/api/disposals/:id/complete', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canCompleteDisposal(auth.session, doc)) return FORBIDDEN('Bạn không có quyền hoàn thành phiếu xuất huỷ')
    const r = completeDisposal(doc, auth.user.id)
    if (!('ok' in r)) return fail(r)
    audit(auth.user, doc, `${DISPOSAL_STATUS_LABELS.draft} → ${DISPOSAL_STATUS_LABELS.completed}`)
    enqueueDisposal(doc.id)
    return HttpResponse.json(toDisposalDetail(doc))
  }),

  // Huỷ phiếu tạm cần quyền tạo; huỷ phiếu Hoàn thành (hoàn tồn) cần quyền hoàn thành.
  http.post('/api/disposals/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    const allowed = doc.status === 'completed'
      ? canCompleteDisposal(auth.session, doc)
      : canCreateDisposal(auth.session, doc)
    if (!allowed) return FORBIDDEN('Bạn không có quyền huỷ phiếu này')
    const r = cancelDisposal(doc, auth.user.id)
    if (!('ok' in r)) return fail(r)
    audit(auth.user, doc, `${DISPOSAL_STATUS_LABELS[r.from]} → ${DISPOSAL_STATUS_LABELS.cancelled}`)
    return HttpResponse.json(toDisposalDetail(doc))
  }),

  http.post('/api/disposals/:id/favourite', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canAccessBranch(auth.session, doc.branchId)) return FORBIDDEN('Bạn không có quyền với phiếu này')
    doc.isFavourite = !doc.isFavourite
    return HttpResponse.json({ isFavourite: doc.isFavourite })
  }),
]
