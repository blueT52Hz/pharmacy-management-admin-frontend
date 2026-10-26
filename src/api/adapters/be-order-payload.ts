import type { CreateSalesOrderInput, PaymentMethod } from '@/api/contract'

/**
 * Payload đơn bán gửi BE. Chỉ trường DTO (`forbidNonWhitelisted` → 400): `discount` → `discountAmount`,
 * `interactionOverride` gửi nguyên; gửi `priceBookId` (nếu có); KHÔNG gửi `paymentMethod, customerId, lines, drugId, unitId, qty`.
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
  items: { productUnitId: string; quantity: number }[]
  customerPhone?: string
  customerName?: string
  note?: string
  prescription?: { code: string; prescriberName: string }
  discountAmount?: number
  interactionOverride?: { reason: string; warningIds: string[]; warningSummaries: string[] }
}

export function toBeOrderCreate(input: CreateSalesOrderInput, ctx: BeOrderPayloadContext): BeOrderCreateBody {
  if (input.lines.length > MAX_LINES) throw new Error(`BE chỉ nhận tối đa ${MAX_LINES} dòng hàng/đơn`)
  // Trùng đơn vị → BE 1002: gộp số lượng ở FE.
  const qtyByUnit = new Map<string, number>()
  for (const l of input.lines) {
    if (!Number.isInteger(l.qty)) throw new Error('BE chỉ nhận số lượng nguyên')
    const productUnitId = ctx.resolveProductUnitId(l.drugId, l.unitId)
    if (!productUnitId) throw new Error('Không tìm thấy đơn vị tính của thuốc trên BE — tải lại danh mục rồi thử lại')
    qtyByUnit.set(productUnitId, (qtyByUnit.get(productUnitId) ?? 0) + l.qty)
  }
  const body: BeOrderCreateBody = {
    branchId: input.branchId,
    items: [...qtyByUnit].map(([productUnitId, quantity]) => ({ productUnitId, quantity })),
  }
  // Khách không SĐT → BE là khách lẻ (không gửi tên).
  if (input.customerPhone?.trim()) {
    const phone = normalizeVnPhone(input.customerPhone)
    if (!phone) throw new Error('SĐT khách không hợp lệ — sửa hồ sơ khách hoặc bỏ chọn')
    body.customerPhone = phone
    if (input.customerName?.trim()) body.customerName = input.customerName.trim()
  }
  if (input.priceBookId) body.priceBookId = input.priceBookId
  if (input.note?.trim()) body.note = input.note.trim()
  if (input.prescription) {
    const code = input.prescription.code?.trim()
    if (!code) throw new Error('Bán thuốc theo đơn: nhập mã đơn thuốc')
    body.prescription = { code, prescriberName: input.prescription.doctorName.trim() }
  }
  const discount = Math.round(input.discount ?? 0)
  if (discount > 0) body.discountAmount = discount
  if (input.interactionOverride) {
    const o = input.interactionOverride
    body.interactionOverride = { reason: o.reason.trim(), warningIds: o.warningIds, warningSummaries: o.warningSummaries }
  }
  return body
}

const BE_METHOD = { cash: 'CASH', transfer: 'BANK_TRANSFER', card: 'CARD' } as const

/** Mã giao dịch chỉ gửi cho chuyển khoản / thẻ (BE unique theo (hình thức, mã)). */
export function toBePayBody(arg: { paymentMethod: PaymentMethod; transactionCode?: string }) {
  const code = arg.transactionCode?.trim()
  return {
    method: BE_METHOD[arg.paymentMethod],
    ...(arg.paymentMethod !== 'cash' && code ? { transactionCode: code } : {}),
  } as { method: (typeof BE_METHOD)[PaymentMethod]; transactionCode?: string }
}
