import {
  DQG_ERROR_BRANCH_NOT_CONNECTED,
  DQG_TX_STATUS_LABELS,
  type DqgDocType,
  type DqgTransaction,
  type DqgTxStatus,
} from '@/api/contract'
import { store } from '@/mocks/store'
import { resolveDraft } from './dqg-payload'
import type { DqgDraft, DqgTransactionRecord } from './dqg-types'

/**
 * Vòng đời giao dịch liên thông MÔ PHỎNG. Độ trễ và tỷ lệ kết quả dưới đây do
 * ta tự đặt để demo — spec không nêu thời gian xử lý (docs/dqg-field-mapping.md,
 * mục 10 và điểm #20). Trạng thái là giá trị NGUYÊN VĂN của spec v1.1 tr.41.
 */

const ACCEPTED_UNTIL_MS = 3_000
const PROCESSING_UNTIL_MS = 9_000

/**
 * Chia 10 thùng; thùng này bị từ chối → 10%, còn lại hoàn tất → 90%.
 * Số 3 chọn để vòng `rejected` xuất hiện sớm khi demo (bản ghi thứ 4 của phiên),
 * vẫn đúng tỷ lệ 1/10 về lâu dài.
 */
const REJECTED_BUCKET = 3

/** Thông điệp lỗi mẫu đúng kiểu DQG (`messages` là array[string], tr.28). */
const SAMPLE_REJECT_MESSAGES = [
  'Thiếu số lô tại dòng 2',
  'drug_id không tồn tại trong danh mục',
  'Số lượng không khớp đơn vị quy đổi',
]

const find = (txId: string) => store.dqgTransactions.find((t) => t.id === txId)

/**
 * Băm TIỀN ĐỊNH: tổng mã ký tự của chuỗi. KHÔNG dùng Math.random() — random thì
 * tra trạng thái hai lần ra hai kết quả khác nhau và không ai debug được.
 */
function checksum(key: string): number {
  let sum = 0
  for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i)
  return sum
}

/**
 * Kết quả cuối của một lần gửi, suy ra từ (id bản ghi, lần gửi thứ mấy).
 * Gửi lại là lần gửi mới nên có thể ra kết quả khác — nhưng cùng một lần gửi
 * thì tra bao nhiêu lần cũng ra đúng một kết quả.
 */
function finalOutcome(rec: DqgTransactionRecord): {
  status: 'completed' | 'rejected'
  messages: string[]
} {
  const h = checksum(`${rec.id}#${rec.sendAttempts}`)
  if (h % 10 !== REJECTED_BUCKET) return { status: 'completed', messages: [] }
  const i = h % SAMPLE_REJECT_MESSAGES.length
  return {
    status: 'rejected',
    messages: [
      SAMPLE_REJECT_MESSAGES[i],
      SAMPLE_REJECT_MESSAGES[(i + 1) % SAMPLE_REJECT_MESSAGES.length],
    ],
  }
}

/**
 * Cập nhật trạng thái theo thời gian trôi từ `sentAt`. Không đụng checkCount:
 * đây là phần "backend tự theo dõi nền", khác với người dùng bấm Tra trạng thái.
 * Chỉ bản ghi đang accepted/processing mới đổi; trạng thái kết thúc đứng yên.
 */
export function refreshStatus(rec: DqgTransactionRecord, now = Date.now()): void {
  if (rec.status !== 'accepted' && rec.status !== 'processing') return
  if (!rec.sentAt) return

  const elapsed = now - Date.parse(rec.sentAt)
  if (elapsed < ACCEPTED_UNTIL_MS) {
    rec.status = 'accepted'
  } else if (elapsed <= PROCESSING_UNTIL_MS) {
    rec.status = 'processing'
  } else {
    const out = finalOutcome(rec)
    rec.status = out.status
    rec.messages = out.messages
  }
}

/**
 * Tạo bản ghi `not_sent` khi chứng từ được xác nhận. KHÔNG tự gửi: để người
 * dùng thấy và bấm Gửi thì mới quan sát được vòng đời.
 * Mỗi chứng từ chỉ có một bản ghi: gọi lại với cùng (docType, docId) trả bản cũ.
 */
export function createTransaction(
  docType: DqgDocType,
  docId: string,
  docCode: string,
  branchId: string,
  draft: DqgDraft
): DqgTransactionRecord {
  const existing = store.dqgTransactions.find(
    (t) => t.docType === docType && t.docId === docId
  )
  if (existing) return existing

  const rec: DqgTransactionRecord = {
    id: `dqgtx-${store.dqgTransactions.length + 1}`,
    docType,
    docCode,
    docId,
    branchId,
    status: 'not_sent',
    checkCount: 0,
    messages: [],
    draft,
    sendAttempts: 0,
  }
  store.dqgTransactions.push(rec)
  return rec
}

export type TransitionResult =
  | { ok: true; record: DqgTransactionRecord }
  | { ok: false; code: string; error: string; details?: unknown }

/** Trạng thái được phép GỬI. Mọi trạng thái khác chỉ được tra, không gửi lại. */
const SENDABLE: DqgTxStatus[] = ['not_sent', 'rejected', 'error']

/**
 * Gửi (hoặc gửi lại) lên DQG.
 *  - Chỉ `not_sent` / `rejected` / `error`. Đã tiếp nhận thì tra trạng thái, không gửi lại:
 *    DQG không có API xoá, gửi trùng = hai chứng từ không rút lại được.
 *  - Mọi dòng phải ghép mã quốc gia, không thì `UNMAPPED_DRUGS` kèm tên thuốc.
 */
export function sendTransaction(txId: string, now = Date.now()): TransitionResult {
  const rec = find(txId)
  if (!rec) return { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy bản ghi liên thông' }

  if (rec.status === 'skipped') {
    return {
      ok: false,
      code: 'OUT_OF_SCOPE',
      error: 'Chứng từ phát sinh trước khi chi nhánh kết nối CSDL Dược: không thuộc phạm vi liên thông và không gửi bổ sung được.',
    }
  }
  if (!SENDABLE.includes(rec.status)) {
    return {
      ok: false,
      code: 'INVALID_STATUS',
      error: `Chứng từ đang ở trạng thái "${DQG_TX_STATUS_LABELS[rec.status]}", không gửi lại được. Hãy tra trạng thái thay vì gửi lại để tránh tạo chứng từ trùng.`,
    }
  }

  // Chi nhánh phải kết nối tài khoản CSDL Dược (spec Q2). Chuỗi phải đủ mã chi nhánh + GCN.
  const conn = store.dqgConnections.find((c) => c.branchId === rec.branchId)
  if (!conn) {
    return {
      ok: false,
      code: DQG_ERROR_BRANCH_NOT_CONNECTED,
      error: 'Chi nhánh chưa kết nối tài khoản CSDL Dược. Hãy kết nối ở màn hình Kết nối CSDL Dược rồi gửi.',
    }
  }
  if (conn.connectionType === 'chain' && (!conn.storeId || !conn.practiceLicenseCode)) {
    return {
      ok: false,
      code: DQG_ERROR_BRANCH_NOT_CONNECTED,
      error: 'Chi nhánh thuộc chuỗi nhưng thiếu mã chi nhánh hoặc số GCN trên CSDL Dược. Hãy sửa thiết lập kết nối.',
    }
  }
  const chain =
    conn.connectionType === 'chain' && conn.storeId && conn.practiceLicenseCode
      ? { storeId: conn.storeId, practiceLicenseCode: conn.practiceLicenseCode }
      : undefined

  const resolved = resolveDraft(rec.docType, rec.draft, chain)
  if (!resolved.ok) return resolved

  rec.sendAttempts += 1
  rec.transactionId = `DQG-TX-${now}`
  rec.sentAt = new Date(now).toISOString()
  rec.status = 'accepted'
  rec.messages = []
  rec.checkCount = 0
  rec.lastCheckedAt = undefined
  // Ảnh chụp đúng cái đã gửi (mã quốc gia tại thời điểm gửi).
  rec.payloadSnapshot = resolved.payload
  return { ok: true, record: rec }
}

/** Người dùng bấm Tra trạng thái: cập nhật theo thời gian và tăng `checkCount`. */
export function checkTransactionStatus(txId: string, now = Date.now()): TransitionResult {
  const rec = find(txId)
  if (!rec) return { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy bản ghi liên thông' }
  if (rec.status === 'not_sent' || rec.status === 'skipped') {
    return { ok: false, code: 'NOT_SENT', error: 'Chứng từ chưa được gửi, chưa có gì để tra trạng thái' }
  }
  refreshStatus(rec, now)
  rec.checkCount += 1
  rec.lastCheckedAt = new Date(now).toISOString()
  return { ok: true, record: rec }
}

/**
 * Bản ghi trả ra ngoài: bỏ phần nội bộ (nháp, số lần gửi). `payloadSnapshot`
 * chỉ trả khi `includePayload` (manager/owner) — chứa giá và thuốc kiểm soát.
 */
export function toTransactionDto(
  rec: DqgTransactionRecord,
  includePayload: boolean
): DqgTransaction {
  return {
    id: rec.id,
    docType: rec.docType,
    docCode: rec.docCode,
    docId: rec.docId,
    branchId: rec.branchId,
    status: rec.status,
    transactionId: rec.transactionId,
    sentAt: rec.sentAt,
    lastCheckedAt: rec.lastCheckedAt,
    checkCount: rec.checkCount,
    messages: rec.messages,
    warnings: [],
    payloadSnapshot: includePayload ? rec.payloadSnapshot : undefined,
  }
}
