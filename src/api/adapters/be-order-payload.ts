import type { BePaymentMethod, CreateSalesOrderInput } from '@/api/contract'
import { toBeOrderHealthRecords } from './be-order-health-payload'

/**
 * Payload đơn bán gửi BE. Chỉ trường DTO (`forbidNonWhitelisted` → 400). KHÔNG gửi giảm giá: BE bỏ
 * `discountAmount` ở bán tại quầy (lỗi bảo mật #6, 2026-11-05) → gửi là 400. ghi đè tương tác gửi dạng `interactionApprovalTokens` (các phiếu duyệt); gửi `priceBookId` (nếu có); KHÔNG gửi `paymentMethod, customerId, lines, drugId, unitId, qty`.
 * Lỗi nhập liệu ném `Error` tiếng Việt để caller hiện nguyên câu.
 */
const MAX_LINES = 100

/** Chuẩn hoá SĐT VN: bỏ khoảng/chấm/gạch/ngoặc, `+84`/`84` → `0`; hợp lệ `^0\d{9,10}$`, sai → null. */
export function normalizeVnPhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  let s = raw.replace(/[\s.\-()]/g, '')
  if (s.startsWith('+84')) s = `0${s.slice(3)}`
  else if (/^84\d{9,10}$/.test(s)) s = `0${s.slice(2)}`
  return /^0\d{9,10}$/.test(s) ? s : null
}

export interface BeOrderPayloadContext {
  resolveProductUnitId: (drugId: string, unitId: string) => string | undefined
}

export interface BeOrderCreateBody {
  branchId: string
  priceBookId?: string
  /** `forWhom`: nhãn "Mua cho" của dòng (bỏ khi trống). */
  items: { productUnitId: string; quantity: number; forWhom?: string }[]
  customerPhone?: string
  customerName?: string
  note?: string
  prescription?: { code?: string; prescriberName?: string; prescribedAt?: string; facility?: string; diagnosis?: string }
  /** Phiếu duyệt (`POST /sales/interaction-approvals`) khi giỏ có cảnh báo tương tác nghiêm trọng. */
  interactionApprovalTokens?: string[]
  /** Bệnh sử khai ngay trong đơn (tối đa 10); cần quyền `health-record:create`. */
  healthRecords?: { forWhom: string; content: string }[]
  /** Khách (hoặc người mua) đồng ý lưu thông tin sức khoẻ; chỉ gửi `true`. */
  healthConsent?: boolean
}

/** Body `PUT /order/:id/items` — DTO chỉ nhận dòng, đơn thuốc, ghi đè tương tác. */
export type BeOrderReplaceBody = Pick<BeOrderCreateBody, 'items' | 'prescription' | 'interactionApprovalTokens'>

export type BeOrderLinesInput = Pick<CreateSalesOrderInput, 'lines' | 'prescription' | 'interactionOverride'>

/**
 * Phần chung của lập đơn và thay dòng đơn PENDING: dòng (gộp trùng đơn vị), đơn thuốc, ghi đè tương tác.
 * Thay dòng chỉ gửi đúng phần này — khách, ghi chú, bảng giá, chi nhánh BE không nhận khi sửa (400).
 */
export function toBeOrderReplace(input: BeOrderLinesInput, ctx: BeOrderPayloadContext): BeOrderReplaceBody {
  if (input.lines.length > MAX_LINES) throw new Error(`BE chỉ nhận tối đa ${MAX_LINES} dòng hàng/đơn`)
  // Trùng đơn vị → BE 1002: gộp số lượng ở FE. Cùng đơn vị mà khác "Mua cho" thì không gộp được (BE một dòng/đơn vị).
  const byUnit = new Map<string, { quantity: number; forWhom?: string }>()
  for (const l of input.lines) {
    if (!Number.isInteger(l.qty)) throw new Error('BE chỉ nhận số lượng nguyên')
    const productUnitId = ctx.resolveProductUnitId(l.drugId, l.unitId)
    if (!productUnitId) throw new Error('Không tìm thấy đơn vị tính của thuốc trên BE - tải lại danh mục rồi thử lại')
    const forWhom = l.forWhom?.trim() || undefined
    const prev = byUnit.get(productUnitId)
    if (prev && prev.forWhom !== forWhom) {
      throw new Error('Cùng một thuốc và đơn vị tính chỉ có một dòng trên đơn: đặt cùng "Mua cho" hoặc đổi đơn vị tính của một dòng')
    }
    byUnit.set(productUnitId, { quantity: (prev?.quantity ?? 0) + l.qty, forWhom })
  }
  const body: BeOrderReplaceBody = {
    items: [...byUnit].map(([productUnitId, v]) => ({
      productUnitId, quantity: v.quantity, ...(v.forWhom ? { forWhom: v.forWhom } : {}),
    })),
  }
  // Mọi trường đơn thuốc đều tuỳ chọn; có object (kể cả `{}`) thì BE ghi đè toàn bộ. Ô trống không gửi.
  if (input.prescription) {
    const rx = input.prescription
    const fields = {
      code: rx.code,
      prescriberName: rx.doctorName,
      prescribedAt: rx.prescribedAt,
      facility: rx.facility,
      diagnosis: rx.diagnosis,
    }
    body.prescription = Object.fromEntries(
      Object.entries(fields).flatMap(([key, value]) => (value?.trim() ? [[key, value.trim()]] : [])),
    )
  }
  // BE không nhận nội dung ghi đè do client tự khai: chỉ nhận phiếu duyệt có chữ ký (BE ký theo đúng giỏ, người bán).
  if (input.interactionOverride?.approvalTokens?.length) {
    body.interactionApprovalTokens = input.interactionOverride.approvalTokens
  }
  return body
}

export function toBeOrderCreate(input: CreateSalesOrderInput, ctx: BeOrderPayloadContext): BeOrderCreateBody {
  const body: BeOrderCreateBody = { branchId: input.branchId, ...toBeOrderReplace(input, ctx) }
  // Khách không SĐT → BE là khách lẻ (không gửi tên).
  if (input.customerPhone?.trim()) {
    const phone = normalizeVnPhone(input.customerPhone)
    if (!phone) throw new Error('SĐT khách không hợp lệ - sửa hồ sơ khách hoặc bỏ chọn')
    body.customerPhone = phone
    if (input.customerName?.trim()) body.customerName = input.customerName.trim()
  }
  if (input.priceBookId) body.priceBookId = input.priceBookId
  if (input.note?.trim()) body.note = input.note.trim()
  // Bệnh sử khai trong đơn: chỉ gửi khi có bản; đồng ý chỉ gửi `true` (BE tự quyết có cần hay không).
  const records = toBeOrderHealthRecords(input.healthRecords)
  if (records.length > 0) {
    body.healthRecords = records
    if (input.healthConsent === true) body.healthConsent = true
  }
  return body
}

const BE_METHOD = { cash: 'CASH', transfer: 'BANK_TRANSFER', card: 'CARD' } as const

/** Mã giao dịch chỉ gửi cho chuyển khoản / thẻ (BE unique theo (hình thức, mã)). */
export function toBePayBody(arg: { paymentMethod: BePaymentMethod; transactionCode?: string; note?: string }) {
  const code = arg.transactionCode?.trim()
  const note = arg.note?.trim()
  return {
    method: BE_METHOD[arg.paymentMethod],
    ...(arg.paymentMethod !== 'cash' && code ? { transactionCode: code } : {}),
    ...(note ? { note } : {}),
  } as { method: (typeof BE_METHOD)[BePaymentMethod]; transactionCode?: string; note?: string }
}
