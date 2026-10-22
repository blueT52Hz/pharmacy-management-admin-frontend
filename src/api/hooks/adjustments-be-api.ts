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
  /** Chọn một trạng thái; nhiều/không chọn → bỏ lọc (BE chỉ nhận 1). */
  statuses?: BeAdjustmentStatus[]
  /** Ngày `YYYY-MM-DD` theo `createdAt` (ngày VN). */
  from?: string
  to?: string
  /** Tìm theo mã phiếu. */
  code?: string
  page: number
  pageSize: number
}

/** Query BE: bỏ trường rỗng; `status` chỉ gửi khi đúng 1 giá trị. */
function toQuery(type: BeAdjustmentType, p: Omit<BeAdjustmentListParams, 'page' | 'pageSize'>) {
  return {
    type,
    branchId: p.branchId || undefined,
    status: p.statuses?.length === 1 ? p.statuses[0] : undefined,
    fromDate: p.from || undefined,
    toDate: p.to || undefined,
    search: p.code?.trim() || undefined,
  }
}

export async function beAdjustmentDetail(id: string): Promise<BeAdjustmentDetail> {
  return beAdjustmentDetailSchema.parse((await api.get(`/stock-adjustment/${id}`)).data)
}

export interface BeAdjustmentPage {
  items: BeAdjustmentDetail[]
  total: number
  page: number
  pageSize: number
}

/** Một trang phiếu (mới nhất trước) kèm chi tiết từng phiếu để có dòng + tổng thật. */
export async function beListAdjustments(type: BeAdjustmentType, p: BeAdjustmentListParams): Promise<BeAdjustmentPage> {
  const { page, pageSize, ...rest } = p
  const res = bePageSchema(beAdjustmentSummarySchema).parse(
    (await api.get('/stock-adjustment', { params: { ...toQuery(type, rest), page, limit: pageSize } })).data
  )
  const items = await mapConcurrent(res.hits, DETAIL_CONCURRENCY, (h) => beAdjustmentDetail(h.id))
  return { items, total: res.total, page: res.page, pageSize: res.limit }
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

/** DRAFT → CONFIRMED, ghi sổ kho. Tồn âm/dưới phần giữ → 1700; lần 2 → 1701. */
export async function beConfirmAdjustment(id: string): Promise<BeAdjustmentDetail> {
  return parse((await api.post(`/stock-adjustment/${id}/confirm`)).data)
}

/** Chỉ huỷ được phiếu DRAFT (CONFIRMED → 1701). Lý do bắt buộc ≤500. */
export async function beCancelAdjustment(id: string, reason: string): Promise<BeAdjustmentDetail> {
  return parse((await api.post(`/stock-adjustment/${id}/cancel`, { reason })).data)
}
