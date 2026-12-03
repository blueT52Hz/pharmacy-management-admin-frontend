import { z } from 'zod'
import {
  bePageSchema, type AllocationPreview, type CreateSalesOrderInput, type PreviewAllocationRequest, type SalesOrderDetail,
  type SalesOrderStatus,
} from '@/api/contract'
import {
  beOrderDetailSchema,
  beOrderSummarySchema,
  toBeOrderStatus,
  toFeSalesOrderDetail,
  type BeOrderDetail,
} from '@/api/adapters/be-order-adapter'
import { toBeOrderCreate, toBeOrderReplace, toBePayBody, type BeOrderLinesInput } from '@/api/adapters/be-order-payload'
import { bePosProductSchema, type BePosProduct } from '@/api/adapters/be-pos-product-adapter'
import { api } from '@/api/client'
import { mapConcurrent } from './be-map-concurrent'
import { buildProductUnitResolver, type ProductUnitResolver } from './be-product-unit-lookup'

/**
 * Gọi BE `/order` cho POS + Hoá đơn bán khi domain `sales-order` thật (đợt 7). Hàm ghi trả detail BE thô
 * (`BeOrderDetail`) để hook đưa vào replay store mock; hàm đọc trả view model FE. Danh sách: BE list không có
 * dòng/lô/thanh toán → tải chi tiết từng đơn (≤5 song song, R9).
 */
const DETAIL_CONCURRENCY = 5

export async function beOrderDetailRaw(id: string): Promise<BeOrderDetail> {
  return beOrderDetailSchema.parse((await api.get(`/order/${id}`)).data)
}

/** Tra unitId FE từ productUnitId BE (đọc store mock; thiếu thì GET /product). */
async function unitResolverFor(orders: BeOrderDetail[]): Promise<ProductUnitResolver> {
  // F6: cầu nối chạy nền — chờ nạp xong mới đọc store (lỗi → reject, không đọc dữ liệu seed).
  await (await import('@/mocks/bridge/catalog-bridge')).waitCatalogBridge()
  const { store } = await import('@/mocks/store')
  const known = new Set(store.drugUnitConversions.map((c) => c.id))
  // Chỉ dòng chưa có trong store mới cần GET /product (thuốc mới tạo trong phiên).
  const lines = orders.flatMap((o) => o.items).filter((i) => !known.has(i.productUnitId)).map((i) => ({ drugId: i.productId, unitId: i.productUnitId }))
  return buildProductUnitResolver(lines)
}

export async function toFeOrder(raw: BeOrderDetail): Promise<SalesOrderDetail> {
  const r = await unitResolverFor([raw])
  return toFeSalesOrderDetail(raw, r.unitIdOf)
}

export async function beOrderDetail(id: string): Promise<SalesOrderDetail> {
  return toFeOrder(await beOrderDetailRaw(id))
}

export interface BeListOrdersParams {
  /** null = Toàn chuỗi (không gửi branchId; BE trả mọi chi nhánh cho ADMIN). */
  branchId: string | null
  /** Chọn 1 trạng thái; nhiều/không → bỏ lọc (BE chỉ nhận 1). */
  status?: SalesOrderStatus
  /** Mã đơn hoặc SĐT khách. */
  search?: string
  page: number
  pageSize: number
}

/** Một trang đơn (mới nhất trước) kèm chi tiết từng đơn để có dòng/lô/thanh toán. */
export async function beListOrders(p: BeListOrdersParams) {
  const res = bePageSchema(beOrderSummarySchema).parse(
    (
      await api.get('/order', {
        params: {
          branchId: p.branchId ?? undefined,
          status: p.status ? toBeOrderStatus(p.status) : undefined,
          search: p.search?.trim() || undefined,
          page: p.page,
          limit: p.pageSize,
        },
      })
    ).data
  )
  const raws = await mapConcurrent(res.hits, DETAIL_CONCURRENCY, (h) => beOrderDetailRaw(h.id))
  const r = await unitResolverFor(raws)
  const items = raws.map((raw) => toFeSalesOrderDetail(raw, r.unitIdOf))
  return { items, total: res.total, page: res.page, pageSize: res.limit }
}

/** Lập đơn PENDING + giữ lô FEFO. Chưa thu tiền. Trả detail BE thô. */
export async function beCreatePosOrder(input: CreateSalesOrderInput): Promise<BeOrderDetail> {
  const ctx = await buildProductUnitResolver(input.lines)
  return beOrderDetailSchema.parse((await api.post('/order/pos', toBeOrderCreate(input, ctx))).data)
}

/**
 * Thay toàn bộ dòng đơn PENDING (`PUT /order/:id/items`): BE nhả phần đang giữ rồi chọn lô FEFO lại, giữ nguyên mã đơn,
 * khách, ghi chú, bảng giá. Thiếu hàng → 1700 và đơn giữ nguyên dòng cũ. Trả detail BE thô.
 */
export async function beReplaceOrderItems(id: string, input: BeOrderLinesInput): Promise<BeOrderDetail> {
  const ctx = await buildProductUnitResolver(input.lines)
  return beOrderDetailSchema.parse((await api.put(`/order/${id}/items`, toBeOrderReplace(input, ctx))).data)
}

export async function bePayOrder(
  id: string,
  arg: { paymentMethod: 'cash' | 'transfer' | 'card'; transactionCode?: string; note?: string }
): Promise<BeOrderDetail> {
  return beOrderDetailSchema.parse((await api.post(`/order/${id}/pay`, toBePayBody(arg))).data)
}

/** Huỷ đơn PENDING — lý do bắt buộc ≤500. */
export async function beCancelOrder(id: string, reason: string): Promise<BeOrderDetail> {
  return beOrderDetailSchema.parse((await api.post(`/order/${id}/cancel`, { reason: reason.trim().slice(0, 500) })).data)
}

export type BeRefundMethod = 'cash' | 'transfer' | 'card'
const BE_REFUND_METHOD = { cash: 'CASH', transfer: 'BANK_TRANSFER', card: 'CARD' } as const

export interface BeVoidInput {
  reason: string
  /** Số tiền đã hoàn cho khách: bắt buộc khi đơn > 0đ, luôn = tổng đơn (không hoàn thiếu). Đơn 0đ: bỏ trống. */
  refundAmount?: number
  /** Bắt buộc khi có `refundAmount`. */
  refundMethod?: BeRefundMethod
}

/**
 * Huỷ hoá đơn ĐÃ THU: hàng về đúng lô đã bán + ghi lượt hoàn tiền (`payments[].kind = REFUND`).
 * Lỗi bảo mật #1 (2026-11-05): body `{ reason, refundAmount, refundMethod }` — lý do bắt buộc ≤500.
 */
export async function beVoidOrder(id: string, input: BeVoidInput): Promise<BeOrderDetail> {
  const body = {
    reason: input.reason.trim().slice(0, 500),
    ...(input.refundAmount !== undefined && input.refundMethod
      ? { refundAmount: Math.round(input.refundAmount), refundMethod: BE_REFUND_METHOD[input.refundMethod] }
      : {}),
  }
  return beOrderDetailSchema.parse((await api.post(`/order/${id}/void`, body)).data)
}

const bePreviewSchema = z.array(z.object({
  productUnitId: z.string(),
  productId: z.string(),
  baseQuantity: z.coerce.number(),
  allocations: z.array(z.object({
    batchId: z.string(), batchNumber: z.string(), expiryDate: z.string().nullish(), quantity: z.coerce.number(),
  })),
  availableQuantity: z.coerce.number(),
  shortfall: z.coerce.number(),
}))

type BePreviewRow = z.infer<typeof bePreviewSchema>[number]

/**
 * Kết quả BE cho các dòng ĐÃ GỘP → mỗi dòng giỏ một preview, đúng thứ tự giỏ (màn bán lấy `previews[i]`).
 * Dòng trùng đơn vị (nút ＋) chia lô FEFO lần lượt: dòng trên lấy lô cận hạn trước, dòng dưới lấy phần còn lại.
 * Thiếu hàng: mọi dòng của nhóm cùng báo tồn có / thiếu của cả nhóm (BE chỉ trả số theo nhóm).
 */
export function splitPreviewToLines(
  lines: { drugId: string; unitId: string; qty: number }[],
  groupOf: number[],
  res: BePreviewRow[]
): AllocationPreview[] {
  const pools = res.map((r) => r.allocations.map((a) => ({ ...a })))
  return lines.map((line, i) => {
    const g = groupOf[i]
    const r = res[g]
    const groupQty = lines.reduce((s, l, j) => (groupOf[j] === g ? s + Math.round(l.qty) : s), 0)
    const need = groupQty > 0 ? (r.baseQuantity / groupQty) * Math.round(line.qty) : 0
    const allocations: AllocationPreview['allocations'] = []
    if (r.shortfall === 0) {
      let left = need
      for (const a of pools[g]) {
        if (left <= 0) break
        const take = Math.min(a.quantity, left)
        if (take <= 0) continue
        a.quantity -= take
        left -= take
        allocations.push({
          lotId: a.batchId, lotNumber: a.batchNumber, expDate: (a.expiryDate ?? '').slice(0, 10), qtyInBase: take,
        })
      }
    }
    return {
      drugId: line.drugId,
      unitId: line.unitId,
      qtyInBase: need,
      allocations,
      availableQty: r.availableQuantity,
      shortfall: r.shortfall,
    }
  })
}

/**
 * Xem trước lô FEFO (`POST /order/preview-allocation`) → dạng `AllocationPreview` của FE. Gửi BE thì gộp dòng trùng
 * đơn vị như lúc lập đơn (trùng → 1002); kết quả trả về lại tách đủ từng dòng giỏ (`splitPreviewToLines`).
 */
export async function bePreviewAllocation(input: PreviewAllocationRequest): Promise<AllocationPreview[]> {
  const ctx = await buildProductUnitResolver(input.lines)
  const rows: { productUnitId: string; quantity: number }[] = []
  const groupOf = input.lines.map((l) => {
    const productUnitId = ctx.resolveProductUnitId(l.drugId, l.unitId)
    if (!productUnitId) throw new Error('Không tìm thấy đơn vị tính của thuốc trên BE')
    const g = rows.findIndex((r) => r.productUnitId === productUnitId)
    if (g >= 0) {
      rows[g].quantity += Math.round(l.qty)
      return g
    }
    rows.push({ productUnitId, quantity: Math.round(l.qty) })
    return rows.length - 1
  })
  const res = bePreviewSchema.parse((await api.post('/order/preview-allocation', {
    branchId: input.branchId,
    priceBookId: input.priceBookId,
    items: rows,
  })).data)
  return splitPreviewToLines(input.lines, groupOf, res)
}

export interface BePosProductsParams {
  branchId: string
  search?: string
  barcode?: string
  priceBookId?: string
  limit?: number
}

/** Tra hàng POS (cần `order:create`). ADMIN bắt buộc `branchId`. */
export async function bePosProducts(p: BePosProductsParams): Promise<{ items: BePosProduct[]; total: number }> {
  const res = bePageSchema(bePosProductSchema).parse(
    (
      await api.get('/order/pos-products', {
        params: { branchId: p.branchId, search: p.search?.trim() || undefined, barcode: p.barcode?.trim() || undefined, priceBookId: p.priceBookId, limit: p.limit ?? 20 },
      })
    ).data
  )
  return { items: res.hits, total: res.total }
}
