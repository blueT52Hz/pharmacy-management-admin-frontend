import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import {
  beAdjustmentDetailSchema,
  beAdjustmentSummarySchema,
  type BeAdjustmentDetail,
  type BeAdjustmentStatus,
  type BeAdjustmentType,
} from '@/api/adapters/be-adjustment-adapter'
import type { BeAdjustmentPayload } from '@/api/adapters/be-adjustment-payload'
import { api } from '@/api/client'
import { mapConcurrent } from './be-map-concurrent'
import { fetchAllBePages } from './be-fetch-all-pages'

/**
 * Gọi BE `/stock-adjustment` cho 4 hook điều chỉnh (kiểm kê / xuất huỷ / trả NCC / xuất nội bộ — đợt 6).
 * Mọi hàm trả detail BE thô đã parse; caller map sang FE bằng `be-adjustment-to-fe` và đưa vào replay kho sau
 * confirm. Danh sách: BE list không có dòng/tổng → tải chi tiết từng phiếu (≤5 song song, R5).
 */

/** Số chi tiết tải song song khi dựng danh sách (máy yếu / BE dev). */
const DETAIL_CONCURRENCY = 5

export interface BeAdjustmentListParams {
  branchId?: string | null
  /** Nhiều trạng thái (BE `statuses` csv). */
  statuses?: BeAdjustmentStatus[]
  /** Ngày `YYYY-MM-DD` theo ngày chứng từ (ngày VN). */
  from?: string
  to?: string
  /** Tìm theo mã phiếu. */
  code?: string
  /** Lọc thêm (BE vòng 2): người tạo, người xuất/trả, người nhận, loại xuất, NCC, hàng, lô, ghi chú. */
  createdBy?: string[]
  handlerIds?: string[]
  receiverIds?: string[]
  internalUseTypeIds?: string[]
  supplierId?: string
  product?: string
  lot?: string
  noteQ?: string
  /** Trả NCC: mã chi phí nhập hoàn lại; mã/tên NCC; mã phiếu nhập gốc. */
  refundCodes?: string[]
  supplierQ?: string
  receiptQ?: string
  /** `field` / `-field` (code, countDate|disposedAt|returnedAt|usedAt, completedAt) hoặc `favourite`. */
  sort?: string
  page: number
  pageSize: number
}

const csv = (xs?: string[]) => (xs?.length ? xs.join(',') : undefined)

/** Query BE: bỏ trường rỗng. */
function toQuery(type: BeAdjustmentType, p: Omit<BeAdjustmentListParams, 'page' | 'pageSize'>) {
  return {
    type,
    branchId: p.branchId || undefined,
    statuses: csv(p.statuses),
    fromDate: p.from || undefined,
    toDate: p.to || undefined,
    search: p.code?.trim() || undefined,
    createdBy: csv(p.createdBy),
    handlerIds: csv(p.handlerIds),
    receiverIds: csv(p.receiverIds),
    internalUseTypeIds: csv(p.internalUseTypeIds),
    supplierId: p.supplierId || undefined,
    product: p.product?.trim() || undefined,
    lot: p.lot?.trim() || undefined,
    noteQ: p.noteQ?.trim() || undefined,
    refundCodes: csv(p.refundCodes),
    supplierQ: p.supplierQ?.trim() || undefined,
    receiptQ: p.receiptQ?.trim() || undefined,
    sort: p.sort || undefined,
  }
}

export async function beAdjustmentDetail(id: string): Promise<BeAdjustmentDetail> {
  return beAdjustmentDetailSchema.parse((await api.get(`/stock-adjustment/${id}`)).data)
}

/** Dòng tổng BE (chỉ trả NCC): tổng mọi phiếu khớp lọc, trừ phiếu huỷ. */
const beReturnSummarySchema = z.object({
  goodsAmount: z.coerce.number(), discount: z.coerce.number(), refundExpense: z.coerce.number(),
  totalAmount: z.coerce.number(), supplierPaid: z.coerce.number(), totalQty: z.coerce.number(),
})
export type BeReturnSummary = z.infer<typeof beReturnSummarySchema>

export interface BeAdjustmentPage {
  items: BeAdjustmentDetail[]
  total: number
  page: number
  pageSize: number
  summary?: BeReturnSummary
}

/** Một trang phiếu (mới nhất trước) kèm chi tiết từng phiếu để có dòng + tổng thật. */
export async function beListAdjustments(type: BeAdjustmentType, p: BeAdjustmentListParams): Promise<BeAdjustmentPage> {
  const { page, pageSize, ...rest } = p
  const data = (await api.get('/stock-adjustment', { params: { ...toQuery(type, rest), page, limit: pageSize } })).data
  const res = bePageSchema(beAdjustmentSummarySchema).parse(data)
  const summary = beReturnSummarySchema.safeParse((data as { summary?: unknown })?.summary)
  const items = await mapConcurrent(res.hits, DETAIL_CONCURRENCY, (h) => beAdjustmentDetail(h.id))
  return { items, total: res.total, page: res.page, pageSize: res.limit, summary: summary.success ? summary.data : undefined }
}

/** Toàn bộ phiếu khớp lọc kèm chi tiết — Xuất file. Phiếu quá nhiều → cảnh báo (1+N request). */
export async function beFetchAllAdjustments(
  type: BeAdjustmentType,
  p: Omit<BeAdjustmentListParams, 'page' | 'pageSize'>
): Promise<BeAdjustmentDetail[]> {
  const heads = await fetchAllBePages('/stock-adjustment', beAdjustmentSummarySchema, toQuery(type, p))
  if (heads.length > 200) console.warn(`[stock-adjustment] xuất ${heads.length} phiếu: tải chi tiết từng phiếu sẽ chậm`)
  return mapConcurrent(heads, DETAIL_CONCURRENCY, (h) => beAdjustmentDetail(h.id))
}

const parse = (data: unknown) => beAdjustmentDetailSchema.parse(data)

/** Tạo phiếu DRAFT. Lỗi BE (1002/1602/1706/1708/1711…) ném nguyên để caller toast. */
export async function beCreateAdjustment(body: BeAdjustmentPayload): Promise<BeAdjustmentDetail> {
  return parse((await api.post('/stock-adjustment', body)).data)
}

/** Sửa phiếu DRAFT (thay toàn bộ). Body = payload tạo bỏ `branchId`, `type` (BE không đổi hai trường này). */
export async function beUpdateAdjustment(id: string, body: BeAdjustmentPayload): Promise<BeAdjustmentDetail> {
  const { branchId: _b, type: _t, ...rest } = body
  return parse((await api.put(`/stock-adjustment/${id}`, rest)).data)
}

/** DRAFT → CONFIRMED, ghi sổ kho. Tồn âm/dưới phần giữ → 1700; lần 2 → 1701. */
export async function beConfirmAdjustment(id: string): Promise<BeAdjustmentDetail> {
  return parse((await api.post(`/stock-adjustment/${id}/confirm`)).data)
}

/** Nhân sự chọn làm người xuất/trả/nhận (`GET /stock-adjustment/staff`) — dùng chung 3 màn. */
export async function beAdjustmentStaff(branchId: string | null | undefined): Promise<{ id: string; fullName: string }[]> {
  return z.array(z.object({ id: z.string(), fullName: z.string() }))
    .parse((await api.get('/stock-adjustment/staff', { params: { branchId: branchId || undefined } })).data)
}

/** Đảo sao của phiếu (body rỗng = đảo) → `{isFavourite}`. */
export async function beToggleAdjustmentFavourite(id: string): Promise<{ isFavourite: boolean }> {
  return z.object({ isFavourite: z.boolean() }).parse((await api.post(`/stock-adjustment/${id}/favourite`, {})).data)
}

/** Chỉ huỷ được phiếu DRAFT (CONFIRMED → 1701). Lý do bắt buộc ≤500. */
export async function beCancelAdjustment(id: string, reason: string): Promise<BeAdjustmentDetail> {
  return parse((await api.post(`/stock-adjustment/${id}/cancel`, { reason })).data)
}
