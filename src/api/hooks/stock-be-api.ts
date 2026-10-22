import {
  bePageSchema,
  type BatchStatus,
  type DrugBranchStockRow,
  type DrugLotRow,
  type ProductStockRow,
  type StockBatchRow,
  type StockLedgerRow,
} from '@/api/contract'
import {
  beBatchStatusResultSchema,
  beMovementsPageSchema,
  beProductStockSchema,
  beRecallResultSchema,
  beStockBatchViewSchema,
  toFeBranchStockRow,
  toFeDrugLotRow,
  toFeLedgerRow,
  toFeProductStockRow,
  toFeStockBatchRow,
} from '@/api/adapters/be-stock-adapter'
import { api } from '@/api/client'
import { fetchAllBePages } from './be-fetch-all-pages'

/**
 * Gọi BE `/stock/*` cho hook tồn kho khi domain `stock` thật (đợt 5). Chỉ gửi trường nằm trong DTO
 * (BE `forbidNonWhitelisted`); axios bỏ qua `undefined`. KHÔNG gửi `sort` cho `/stock/movements` (BE trả 400).
 */

/** Toàn bộ lô của một chi nhánh (lặp trang, ≤50×100). `inStockOnly=false` gồm cả lô hết hàng. */
export async function beFetchBranchBatches(params: {
  branchId: string
  productId?: string
  inStockOnly: boolean
}): Promise<StockBatchRow[]> {
  const rows = await fetchAllBePages('/stock/batches', beStockBatchViewSchema, params)
  return rows.map(toFeStockBatchRow)
}

export async function beGetBatch(id: string): Promise<StockBatchRow> {
  return toFeStockBatchRow(beStockBatchViewSchema.parse((await api.get(`/stock/batches/${id}`)).data))
}

/** Bản lô BE thô — replay mở khoá cần `availableQuantity/expiryDate/manufacturingDate`. */
export async function beGetBatchRaw(id: string) {
  return beStockBatchViewSchema.parse((await api.get(`/stock/batches/${id}`)).data)
}

export interface BeProductStockParams {
  branchId?: string | null
  productId?: string
  search?: string
  page: number
  pageSize: number
}

/** Tab Theo hàng: phân trang server. */
export async function beListProductStock(
  p: BeProductStockParams
): Promise<{ items: ProductStockRow[]; total: number; page: number; pageSize: number }> {
  const res = bePageSchema(beProductStockSchema).parse(
    (
      await api.get('/stock/products', {
        params: {
          branchId: p.branchId || undefined, productId: p.productId, search: p.search || undefined,
          page: p.page, limit: p.pageSize,
        },
      })
    ).data
  )
  return { items: res.hits.map(toFeProductStockRow), total: res.total, page: res.page, pageSize: res.limit }
}

/** Chi tiết thuốc: tồn theo từng chi nhánh (≤100 chi nhánh). */
export async function beDrugBranchStock(drugId: string): Promise<DrugBranchStockRow[]> {
  const res = bePageSchema(beProductStockSchema).parse(
    (await api.get('/stock/products', { params: { productId: drugId, page: 1, limit: 100 } })).data
  )
  return res.hits.map(toFeBranchStockRow)
}

/** Chi tiết thuốc: lô còn tồn của chi nhánh (kèm trạng thái lô). */
export async function beDrugLots(drugId: string, branchId: string): Promise<DrugLotRow[]> {
  const rows = await fetchAllBePages('/stock/batches', beStockBatchViewSchema, {
    productId: drugId, branchId, inStockOnly: true,
  })
  return rows.map(toFeDrugLotRow)
}

export interface BeMovementsFilter {
  branchId?: string | null
  productId?: string
  batchId?: string
  /** Enum loại BE (IMPORT, SALE, …) — xem `BE_MOVEMENT_TYPES`. */
  type?: string
  /** YYYY-MM-DD giờ VN. */
  fromDate?: string
  toDate?: string
}

export const MOVEMENTS_PAGE_SIZE = 20

/** Một trang sổ kho (mới nhất trước). `nextCursor` null = hết. */
export async function beMovementsPage(
  filter: BeMovementsFilter,
  cursor?: string
): Promise<{ items: StockLedgerRow[]; nextCursor: string | null }> {
  const res = beMovementsPageSchema.parse(
    (
      await api.get('/stock/movements', {
        params: {
          branchId: filter.branchId || undefined, productId: filter.productId, batchId: filter.batchId,
          type: filter.type || undefined, fromDate: filter.fromDate || undefined, toDate: filter.toDate || undefined,
          cursor, limit: MOVEMENTS_PAGE_SIZE,
        },
      })
    ).data
  )
  return { items: res.items.map(toFeLedgerRow), nextCursor: res.nextCursor ?? null }
}

/** Lô cận hạn (mọi trạng thái, đang còn tồn, gồm đã hết hạn). `total` từ meta phân trang. */
export async function beNearExpiry(p: {
  branchId: string
  days: number
  limit: number
}): Promise<{ items: StockBatchRow[]; total: number }> {
  const res = bePageSchema(beStockBatchViewSchema).parse(
    (await api.get('/stock/reports/near-expiry', { params: { branchId: p.branchId, days: p.days, page: 1, limit: p.limit } })).data
  )
  return { items: res.hits.map(toFeStockBatchRow), total: res.total }
}

/** Đổi trạng thái 1 lô. `reason` bắt buộc khi ≠AVAILABLE (≤1000) — BE trả 1002 nếu thiếu. */
export async function beSetBatchStatus(id: string, body: { status: BatchStatus; reason?: string }) {
  return beBatchStatusResultSchema.parse((await api.patch(`/stock/batches/${id}/status`, body)).data)
}

/** Thu hồi theo (hàng, số lô) trong phạm vi vai trò. Chỉ nâng mức; đã ≥ thì `affected: 0`. */
export async function beRecallBatch(body: {
  productId: string
  batchNumber: string
  status: Exclude<BatchStatus, 'AVAILABLE'>
  reason: string
}) {
  return beRecallResultSchema.parse((await api.post('/stock/batches/recall', body)).data)
}
