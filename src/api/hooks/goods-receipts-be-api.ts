import {
  bePageSchema,
  type CreateGoodsReceiptInput,
  type GoodsReceiptPage,
  type GoodsReceiptSummary,
  type GoodsReceiptWithLines,
  type SupplierReceiptItem,
} from '@/api/contract'
import {
  beReceiptDetailSchema,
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
import { beProductDetailSchema } from '@/api/adapters/be-product-adapter'
import { api } from '@/api/client'
import { fetchAllBePages } from './be-fetch-all-pages'
import type { GoodsReceiptsParams } from './use-goods-receipts'

/**
 * Gọi BE `/goods-receipt` cho hook phiếu nhập khi domain `goods-receipt` thật (đợt 4). Hook giữ chữ ký; kết
 * quả map về view model FE. Hàm `*Raw` trả detail BE thô để hook đưa vào cầu nối kho (replay confirm/cancel).
 */

const parseDetail = (data: unknown) => beReceiptDetailSchema.parse(data)

/** Trang phiếu. `summary` = tổng của trang này (BE không có tổng toàn bộ, R10) — UI bọc BeMissing. */
export async function beListReceipts(params: GoodsReceiptsParams): Promise<GoodsReceiptPage> {
  const res = bePageSchema(beReceiptSummarySchema).parse(
    (await api.get('/goods-receipt', { params: toBeReceiptQuery(params) })).data
  )
  const items = res.hits.map(toFeReceiptSummary)
  const sum = (pick: (r: GoodsReceiptSummary) => number) => items.reduce((s, r) => s + pick(r), 0)
  return {
    items,
    total: res.total,
    page: res.page,
    pageSize: res.limit,
    summary: {
      totalAmount: sum((r) => r.totalAmount),
      goodsAmount: sum((r) => r.goodsAmount),
      discount: sum((r) => r.discount),
      paidAmount: sum((r) => r.paidAmount),
      totalQty: 0,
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

/**
 * Tra id `ProductUnit` BE của (thuốc, ĐVT) cho payload. Id quy đổi đã nạp vào store mock chính là id
 * `ProductUnit` (đợt 3); thuốc chưa có trong store (vừa tạo) thì đọc `/product/:id`.
 */
export async function beBuildUnitContext(input: CreateGoodsReceiptInput): Promise<BeReceiptPayloadContext> {
  const { store } = await import('@/mocks/store')
  const map = new Map<string, string>()
  for (const c of store.drugUnitConversions) map.set(`${c.drugId}|${c.unitId}`, c.id)
  const missing = [...new Set(input.lines.map((l) => l.drugId))].filter(
    (drugId) => !input.lines.some((l) => l.drugId === drugId && map.has(`${drugId}|${l.unitId}`))
  )
  await Promise.all(
    missing.map(async (drugId) => {
      const p = beProductDetailSchema.parse((await api.get(`/product/${drugId}`)).data)
      for (const u of p.units) map.set(`${drugId}|${u.unit.id}`, u.id)
    })
  )
  return { resolveProductUnitId: (drugId, unitId) => map.get(`${drugId}|${unitId}`) }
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

/** Tab "Lịch sử nhập hàng" của NCC: phiếu của NCC (mới nhất trước), 10 dòng/trang. Người tạo BE list không có. */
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
    createdByName: '', totalAmount: r.totalAmount, status: r.status,
  }
}

/** Toàn bộ phiếu của NCC — Xuất file ở tab Lịch sử. */
export async function beFetchAllSupplierReceipts(supplierId: string): Promise<SupplierReceiptItem[]> {
  const rows = await fetchAllBePages('/goods-receipt', beReceiptSummarySchema, { supplierId, sort: 'createdAt:desc' })
  return rows.map(toSupplierReceiptItem)
}
