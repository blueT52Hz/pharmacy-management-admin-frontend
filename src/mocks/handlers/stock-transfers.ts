import { http, HttpResponse } from 'msw'
import {
  createStockTransferSchema,
  receiveTransferSchema,
  TRANSFER_STATUS_LABELS,
  type CreateStockTransferInput,
  type StockTransfer,
  type StockTransferLine,
  type Session,
  type User,
} from '@/api/contract'
import { canAccessBranch, visibleBranchIds } from '@/lib/authz'
import { isExpired } from '@/lib/expiry'
import {
  canApproveLike,
  canDraft,
  canReceive,
  canSubmit,
} from '@/lib/transfer-permissions'
import {
  approveTransfer,
  cancelTransfer,
  receiveTransfer,
  rejectTransfer,
  submitTransfer,
  type TransferResult,
} from '@/mocks/domain/transfer'
import { recordAudit } from '@/mocks/domain/audit'
import { onHandByLot } from '@/mocks/domain/stock'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Xem được phiếu nếu có quyền với một trong hai đầu; nháp chỉ bên gửi thấy. */
const canView = (s: Session, t: StockTransfer) =>
  canAccessBranch(s, t.fromBranchId) ||
  (t.status !== 'draft' && canAccessBranch(s, t.toBranchId))

let transferSeq = 11000
let lineSeq = 12000

const linesOf = (transferId: string) =>
  store.stockTransferLines.filter((l) => l.transferId === transferId)
const withLines = (t: StockTransfer) => ({ ...t, lines: linesOf(t.id) })

/** Mã phiếu DC + ngày + số thứ tự trong ngày, ví dụ DC20261002-001. */
function nextCode(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const prefix = `DC${ymd}-`
  const maxSeq = store.stockTransfers
    .filter((t) => t.code.startsWith(prefix))
    .reduce((m, t) => Math.max(m, Number(t.code.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

/** Kiểm đầu phiếu + từng dòng lô. Trả Response lỗi hoặc null nếu hợp lệ. */
function validateInput(input: CreateStockTransferInput, session: Session): Response | null {
  if (!canAccessBranch(session, input.fromBranchId)) {
    return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh gửi')
  }
  if (input.fromBranchId === input.toBranchId) {
    return apiError(400, 'SAME_BRANCH', 'Không thể chuyển về chính chi nhánh gửi')
  }
  const exists = (id: string) => store.branches.some((b) => b.id === id)
  if (!exists(input.fromBranchId) || !exists(input.toBranchId)) {
    return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
  }

  // Cộng dồn theo lô: hai dòng cùng lô không được cùng thấy đủ tồn.
  const planned = new Map<string, number>()
  for (const [i, line] of input.lines.entries()) {
    const lot = store.lots.find((l) => l.id === line.lotId)
    if (!lot) return apiError(400, 'LOT_NOT_FOUND', `Dòng ${i + 1}: lô không tồn tại`)
    if (lot.drugId !== line.drugId) {
      return apiError(400, 'LOT_DRUG_MISMATCH', `Dòng ${i + 1}: lô không thuộc thuốc đã chọn`)
    }
    if (isExpired(lot.expDate)) {
      return apiError(
        400,
        'EXPIRED_LOT',
        `Dòng ${i + 1}: lô ${lot.lotNumber} đã hết hạn, không thể điều chuyển`
      )
    }
    const total = (planned.get(lot.id) ?? 0) + line.qtyInBase
    planned.set(lot.id, total)
    const onHand = onHandByLot(input.fromBranchId, lot.id)
    if (total > onHand) {
      return apiError(
        400,
        'INSUFFICIENT_STOCK',
        `Dòng ${i + 1}: lô ${lot.lotNumber} chỉ còn ${onHand} tại chi nhánh gửi`
      )
    }
  }
  return null
}

function replaceLines(transferId: string, input: CreateStockTransferInput) {
  store.stockTransferLines = store.stockTransferLines.filter(
    (l) => l.transferId !== transferId
  )
  const fresh: StockTransferLine[] = input.lines.map((l) => ({
    ...l,
    id: `stl-${++lineSeq}`,
    transferId,
  }))
  store.stockTransferLines.push(...fresh)
}

/** Dịch kết quả domain: NOT_FOUND → 404, lỗi nghiệp vụ khác → 409. */
function respond(result: TransferResult, actor: User, summary: string) {
  if (!('ok' in result)) {
    return apiError(result.code === 'NOT_FOUND' ? 404 : 409, result.code, result.error)
  }
  // Chỉ ghi chuyển trạng thái. Biến động tồn đã nằm trong sổ StockMovement.
  recordAudit({
    actor,
    action: 'status_change',
    entityType: 'stock_transfer',
    entityId: result.transfer.id,
    entityLabel: `Phiếu điều chuyển ${result.transfer.code}`,
    summary,
    branchId: result.transfer.fromBranchId,
  })
  return HttpResponse.json(withLines(result.transfer))
}

const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu điều chuyển')

export const stockTransferHandlers = [
  http.get('/api/stock-transfers', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const branchId = url.searchParams.get('branchId')
    const status = url.searchParams.get('status')
    const direction = url.searchParams.get('direction')
    const q = url.searchParams.get('q') ?? ''

    if (branchId && !canAccessBranch(auth.session, branchId)) {
      return FORBIDDEN('Bạn không có quyền xem chi nhánh này')
    }
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))
    const branchName = (id: string) => store.branches.find((b) => b.id === id)?.name ?? ''

    const items = store.stockTransfers
      .filter((t) => {
        const isOut = branchId ? t.fromBranchId === branchId : allowed.includes(t.fromBranchId)
        const isIn = branchId ? t.toBranchId === branchId : allowed.includes(t.toBranchId)
        if (direction === 'outgoing' ? !isOut : direction === 'incoming' ? !isIn : !isOut && !isIn) {
          return false
        }
        if (!canView(auth.session, t)) return false
        // Bên nhận không thấy nháp của bên gửi (kể cả owner khi chỉ xem đầu nhận).
        if (t.status === 'draft' && !isOut) return false
        if (status && t.status !== status) return false
        if (
          q &&
          !(
            matchesText(t.code, q) ||
            matchesText(branchName(t.fromBranchId), q) ||
            matchesText(branchName(t.toBranchId), q)
          )
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt) || b.code.localeCompare(a.code))
      .map(withLines)
    return HttpResponse.json(items)
  }),

  http.get('/api/stock-transfers/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const t = store.stockTransfers.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (!canView(auth.session, t)) return FORBIDDEN('Bạn không có quyền xem phiếu này')
    return HttpResponse.json(withLines(t))
  }),

  // Tạo phiếu NHÁP — chưa đụng tới tồn kho.
  http.post('/api/stock-transfers', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const parsed = createStockTransferSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data
    if (!canDraft(auth.session, input)) return FORBIDDEN('Bạn không có quyền tạo phiếu điều chuyển')
    const invalid = validateInput(input, auth.session)
    if (invalid) return invalid

    const transfer: StockTransfer = {
      id: `st-${++transferSeq}`,
      code: nextCode(),
      fromBranchId: input.fromBranchId,
      toBranchId: input.toBranchId,
      status: 'draft',
      requestedAt: new Date().toISOString(),
      createdBy: auth.user.id,
      note: input.note,
    }
    store.stockTransfers.push(transfer)
    replaceLines(transfer.id, input)
    return HttpResponse.json(withLines(transfer), { status: 201 })
  }),

  http.put('/api/stock-transfers/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const t = store.stockTransfers.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (!canDraft(auth.session, t)) return FORBIDDEN('Bạn không có quyền sửa phiếu này')
    // Từ pending trở đi đã vào luồng duyệt: không sửa.
    if (t.status !== 'draft') {
      return apiError(409, 'INVALID_STATUS', 'Chỉ sửa được phiếu nháp')
    }

    const parsed = createStockTransferSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data
    const invalid = validateInput(input, auth.session)
    if (invalid) return invalid

    // Mã phiếu giữ nguyên.
    Object.assign(t, {
      fromBranchId: input.fromBranchId,
      toBranchId: input.toBranchId,
      note: input.note,
    })
    replaceLines(t.id, input)
    return HttpResponse.json(withLines(t))
  }),

  http.post('/api/stock-transfers/:id/submit', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const t = store.stockTransfers.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (!canSubmit(auth.session, t)) return FORBIDDEN('Bạn không có quyền gửi duyệt phiếu này')
    return respond(submitTransfer(t.id), auth.user, 'Nháp → Chờ duyệt')
  }),

  http.post('/api/stock-transfers/:id/approve', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const t = store.stockTransfers.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (!canApproveLike(auth.session, t)) {
      return FORBIDDEN('Chỉ quản lý chi nhánh gửi hoặc chủ nhà thuốc được duyệt')
    }
    return respond(approveTransfer(t.id, auth.user.id), auth.user, 'Chờ duyệt → Đang chuyển')
  }),

  http.post('/api/stock-transfers/:id/reject', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const t = store.stockTransfers.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (!canApproveLike(auth.session, t)) {
      return FORBIDDEN('Chỉ quản lý chi nhánh gửi hoặc chủ nhà thuốc được từ chối')
    }
    return respond(rejectTransfer(t.id), auth.user, 'Chờ duyệt → Nháp (bị từ chối)')
  }),

  http.post('/api/stock-transfers/:id/receive', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const t = store.stockTransfers.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (!canReceive(auth.session, t)) {
      return FORBIDDEN('Chỉ thủ kho hoặc quản lý chi nhánh nhận được nhận hàng')
    }

    const parsed = receiveTransferSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    return respond(
      receiveTransfer(t.id, auth.user.id, parsed.data.lines),
      auth.user,
      'Đang chuyển → Đã nhận'
    )
  }),

  http.post('/api/stock-transfers/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const t = store.stockTransfers.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (!canApproveLike(auth.session, t)) {
      return FORBIDDEN('Chỉ quản lý chi nhánh gửi hoặc chủ nhà thuốc được huỷ phiếu')
    }
    // Lấy trạng thái cũ trước khi domain đổi nó.
    const from = TRANSFER_STATUS_LABELS[t.status]
    return respond(
      cancelTransfer(t.id, auth.user.id),
      auth.user,
      `${from} → ${TRANSFER_STATUS_LABELS.cancelled}`
    )
  }),
]
