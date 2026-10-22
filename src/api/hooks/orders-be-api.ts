import { bePageSchema, type CreateSalesOrderInput, type SalesOrderDetail, type SalesOrderStatus } from '@/api/contract'
import {
  beOrderDetailSchema,
  beOrderSummarySchema,
  toBeOrderStatus,
  toFeSalesOrderDetail,
  type BeOrderDetail,
} from '@/api/adapters/be-order-adapter'
import { toBeOrderCreate, toBePayBody } from '@/api/adapters/be-order-payload'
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
  branchId: string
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
          branchId: p.branchId,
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

export async function bePayOrder(
  id: string,
  arg: { paymentMethod: 'cash' | 'transfer' | 'card'; transactionCode?: string }
): Promise<BeOrderDetail> {
  return beOrderDetailSchema.parse((await api.post(`/order/${id}/pay`, toBePayBody(arg))).data)
}

/** Huỷ đơn PENDING — lý do bắt buộc ≤500. */
export async function beCancelOrder(id: string, reason: string): Promise<BeOrderDetail> {
  return beOrderDetailSchema.parse((await api.post(`/order/${id}/cancel`, { reason: reason.trim().slice(0, 500) })).data)
}

export interface BePosProductsParams {
  branchId: string
  search?: string
  barcode?: string
  limit?: number
}

/** Tra hàng POS (cần `order:create`). ADMIN bắt buộc `branchId`. */
export async function bePosProducts(p: BePosProductsParams): Promise<{ items: BePosProduct[]; total: number }> {
  const res = bePageSchema(bePosProductSchema).parse(
    (
      await api.get('/order/pos-products', {
        params: { branchId: p.branchId, search: p.search?.trim() || undefined, barcode: p.barcode?.trim() || undefined, limit: p.limit ?? 20 },
      })
    ).data
  )
  return { items: res.hits, total: res.total }
}
