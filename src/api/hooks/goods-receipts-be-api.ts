import { z } from 'zod'
import {
  bePageSchema,
  type CreateGoodsReceiptInput,
  type GoodsReceiptPaymentRow,
  type UpdateGoodsReceiptMetaInput,
  type GoodsReceiptPage,
  type GoodsReceiptSummary,
  type GoodsReceiptWithLines,
  type SupplierReceiptItem,
} from '@/api/contract'
import {
  beReceiptDetailSchema,
  beReceiptListSummarySchema,
  beReceiptSummarySchema,
  toFeReceiptSummary,
  toFeReceiptWithLines,
  type BeReceiptDetail,
} from '@/api/adapters/be-goods-receipt-adapter'
import {
  toBeReceiptCreate,
  toBeReceiptQuery,
  toBeReceiptUpdate,
  type BeReceiptPayloadContext,
} from '@/api/adapters/be-goods-receipt-payload'
import { api } from '@/api/client'
import { fetchAllBePages } from './be-fetch-all-pages'
import { buildProductUnitResolver } from './be-product-unit-lookup'
import type { GoodsReceiptsParams } from './use-goods-receipts'
import { vnLocalInputToIso } from '@/lib/vn-time'

/**
 * Gọi BE `/goods-receipt` cho hook phiếu nhập khi domain `goods-receipt` thật (đợt 4). Hook giữ chữ ký; kết
 * quả map về view model FE. Hàm `*Raw` trả detail BE thô để hook đưa vào cầu nối kho (replay confirm/cancel).
 */

const parseDetail = (data: unknown) => beReceiptDetailSchema.parse(data)
const beReceiptPageSchema = bePageSchema(beReceiptSummarySchema).extend({ summary: beReceiptListSummarySchema })

/** Trang phiếu. `summary` = tổng TOÀN BỘ phiếu khớp lọc (BE gom ở server, bỏ phiếu huỷ). */
export async function beListReceipts(params: GoodsReceiptsParams): Promise<GoodsReceiptPage> {
  const res = beReceiptPageSchema.parse(
    (await api.get('/goods-receipt', { params: toBeReceiptQuery(params) })).data
  )
  const s = res.summary
  return {
    items: res.hits.map(toFeReceiptSummary),
    total: res.total,
    page: res.page,
    pageSize: res.limit,
    summary: {
      totalAmount: s.totalAmount,
      goodsAmount: s.subtotalAmount,
      discount: s.discountAmount,
      paidAmount: s.paidAmount,
      totalQty: s.totalQuantity,
    },
  }
}

/** Toàn bộ phiếu khớp lọc — cho Xuất file (lặp trang limit=100). */
export async function beFetchAllReceipts(params: GoodsReceiptsParams): Promise<GoodsReceiptSummary[]> {
  const { page: _page, limit: _limit, ...query } = toBeReceiptQuery(params)
  return (await fetchAllBePages('/goods-receipt', beReceiptSummarySchema, query)).map(toFeReceiptSummary)
}

export async function beReceiptDetailRaw(id: string): Promise<BeReceiptDetail> {
  return parseDetail((await api.get(`/goods-receipt/${id}`)).data)
}

export async function beReceiptDetail(id: string): Promise<GoodsReceiptWithLines> {
  return toFeReceiptWithLines(await beReceiptDetailRaw(id))
}

/** Chi tiết nhiều phiếu — "File chi tiết". */
export const beReceiptDetails = (ids: string[]) => Promise.all(ids.map(beReceiptDetail))

/** Kết quả ghi: bản FE cho UI + bản BE thô (replay kho). */
export interface BeReceiptWrite {
  view: GoodsReceiptWithLines
  raw: BeReceiptDetail
}
const wrap = (raw: BeReceiptDetail): BeReceiptWrite => ({ raw, view: toFeReceiptWithLines(raw) })

/** Tra id `ProductUnit` BE của (thuốc, ĐVT) cho payload — helper dùng chung `be-product-unit-lookup` (R15). */
export async function beBuildUnitContext(input: CreateGoodsReceiptInput): Promise<BeReceiptPayloadContext> {
  const { resolveProductUnitId } = await buildProductUnitResolver(input.lines)
  return { resolveProductUnitId }
}

export async function beCreateReceipt(input: CreateGoodsReceiptInput): Promise<BeReceiptWrite> {
  const ctx = await beBuildUnitContext(input)
  return wrap(parseDetail((await api.post('/goods-receipt', toBeReceiptCreate(input, ctx))).data))
}

export async function beUpdateReceipt(id: string, input: CreateGoodsReceiptInput): Promise<BeReceiptWrite> {
  const ctx = await beBuildUnitContext(input)
  return wrap(parseDetail((await api.put(`/goods-receipt/${id}`, toBeReceiptUpdate(input, ctx))).data))
}

export async function beConfirmReceipt(id: string): Promise<BeReceiptWrite> {
  return wrap(parseDetail((await api.post(`/goods-receipt/${id}/confirm`)).data))
}

/** Huỷ (cả phiếu đã xác nhận) — lý do bắt buộc ≤500. BE 1707 khi lô đã xuất. */
export async function beCancelReceipt(id: string, reason: string): Promise<BeReceiptWrite> {
  return wrap(parseDetail((await api.post(`/goods-receipt/${id}/cancel`, { reason })).data))
}

/** `paidAmount` = TỔNG đã trả NCC (không phải số trả thêm). */
export async function beUpdateReceiptPayment(id: string, paidAmount: number): Promise<BeReceiptWrite> {
  return wrap(parseDetail((await api.patch(`/goods-receipt/${id}/payment`, { paidAmount })).data))
}

/** Tab "Lịch sử nhập hàng" của NCC: phiếu của NCC (mới nhất trước), 10 dòng/trang.  */
export async function beListSupplierReceipts(supplierId: string, page: number, pageSize = 10) {
  const res = bePageSchema(beReceiptSummarySchema).parse(
    (await api.get('/goods-receipt', { params: { supplierId, page, limit: pageSize, sort: 'createdAt:desc' } })).data
  )
  return { items: res.hits.map(toSupplierReceiptItem), total: res.total, page: res.page, pageSize: res.limit }
}

export const toSupplierReceiptItem = (raw: Parameters<typeof toFeReceiptSummary>[0]): SupplierReceiptItem => {
  const r = toFeReceiptSummary(raw)
  return {
    id: r.id, code: r.code, receiptDate: r.receiptDate, at: r.receiptDate, branchName: r.branchName,
    createdByName: r.createdByName, totalAmount: r.totalAmount, status: r.status,
  }
}

/** Toàn bộ phiếu của NCC — Xuất file ở tab Lịch sử. */
export async function beFetchAllSupplierReceipts(supplierId: string): Promise<SupplierReceiptItem[]> {
  const rows = await fetchAllBePages('/goods-receipt', beReceiptSummarySchema, { supplierId, sort: 'createdAt:desc' })
  return rows.map(toSupplierReceiptItem)
}

/** Người nhập chọn được của chi nhánh (`GET /goods-receipt/receivers`). */
export async function beListReceivers(branchId: string): Promise<{ id: string; fullName: string }[]> {
  const schema = z.array(z.object({ id: z.string(), fullName: z.string() }))
  return schema.parse((await api.get('/goods-receipt/receivers', { params: { branchId } })).data)
}

/** Sửa phiếu ĐÃ NHẬP: người nhập, ngày nhập (ISO datetime), ghi chú. `null` = xoá giá trị. */
export async function beUpdateReceiptMeta(id: string, input: UpdateGoodsReceiptMetaInput): Promise<BeReceiptWrite> {
  // receiptDate là giá trị ô datetime-local (giờ VN) → ISO UTC.
  const receivedAtIso = vnLocalInputToIso(input.receiptDate)
  const body = {
    receiverId: input.receiverId ?? null,
    ...(receivedAtIso ? { receivedAt: receivedAtIso } : {}),
    note: input.note?.trim() ? input.note.trim() : null,
  }
  return wrap(parseDetail((await api.patch(`/goods-receipt/${id}/meta`, body)).data))
}

const bePaymentRowSchema = z.object({
  id: z.string(),
  code: z.string(),
  paidAt: z.string(),
  method: z.enum(['CASH', 'BANK_TRANSFER']),
  amount: z.coerce.number(),
  status: z.enum(['COMPLETED', 'CANCELLED']),
  createdByUser: z.object({ id: z.string(), fullName: z.string() }).nullish(),
})

/** Lịch sử thanh toán một phiếu nhập (`GET /supplier-debt/receipts/:id/payments`, kể cả phiếu chi đã huỷ). */
export async function beListReceiptPayments(receiptId: string): Promise<GoodsReceiptPaymentRow[]> {
  const rows = z.array(bePaymentRowSchema).parse((await api.get(`/supplier-debt/receipts/${receiptId}/payments`)).data)
  return rows.map((r) => ({
    id: r.id, code: r.code, paidAt: r.paidAt, method: r.method === 'BANK_TRANSFER' ? 'transfer' : 'cash',
    amount: r.amount, status: r.status === 'CANCELLED' ? 'cancelled' : 'completed', createdByName: r.createdByUser?.fullName ?? '',
  }))
}
