import { z } from 'zod'
import {
  bePageSchema, branchStockBreakdownSchema, type DrugListItem, type DrugListSummary,
} from '@/api/contract'
import { toBridgedDrug } from './be-product-adapter'

/**
 * Phản hồi 2 endpoint BE T4 → dòng `DrugListItem` của FE, để 2 màn hàng hoá dùng chung cột/chi tiết/thao tác với
 * chế độ mock (`GET /drugs`). Trường sản phẩm đọc bằng `toBridgedDrug` (cùng hình `beProductDetailSchema`).
 */

/** Một trang đã đổi sang dạng FE — chung cho mock `/drugs` và BE. */
export interface ProductListPage {
  items: DrugListItem[]
  total: number
  /** Dòng tổng (chỉ Hàng hoá chi nhánh): cộng trên toàn bộ kết quả lọc. */
  summary?: DrugListSummary
  /** true = BE trả chế độ Toàn chuỗi (`branchId: null`), mỗi dòng có `branchStock.branches`. */
  chain?: boolean
}

const beFiguresSchema = z.object({
  qtyOnHand: z.number(),
  sellable: z.number(),
  avgCost: z.number().nullable(),
  lastPurchaseCost: z.number().nullable(),
  soldLast30Days: z.number(),
  stockoutDate: z.string().nullable(),
  nearestExpiry: z.string().nullable(),
  minStock: z.number().nullable(),
  maxStock: z.number().nullable(),
  branches: z.array(branchStockBreakdownSchema).nullable(),
})

/** Dòng `GET /product` (Danh mục): không có số liệu kho → 0 (các cột kho không hiện ở màn này). */
export function toCatalogListItem(raw: unknown): DrugListItem {
  const { drug, conversions } = toBridgedDrug(raw)
  return { ...drug, conversions, qtyOnHand: 0, avgCost: 0, lastPurchaseCost: 0, stockoutDate: null }
}

/**
 * Dòng `GET /stock/branch-products`. Giá null (chưa có / không được xem giá) → 0 ở trường cũ, giữ null trong
 * `branchStock` để cột hiện "—". `minStock/maxStock` của dòng GIỮ ngưỡng chung của hàng (form sửa / sao chép /
 * chi tiết đọc trường này — ghi đè bằng định mức chi nhánh sẽ lẫn vào ngưỡng chung); định mức chi nhánh chỉ nằm ở
 * `branchStock` (đọc qua `stockLimitsOf`).
 */
export function toBranchProductListItem(raw: unknown): DrugListItem {
  const base = toCatalogListItem(raw)
  const f = beFiguresSchema.parse(raw)
  return {
    ...base,
    qtyOnHand: f.qtyOnHand,
    avgCost: f.avgCost ?? 0,
    lastPurchaseCost: f.lastPurchaseCost ?? 0,
    stockoutDate: f.stockoutDate,
    branchStock: {
      sellable: f.sellable,
      avgCost: f.avgCost,
      lastPurchaseCost: f.lastPurchaseCost,
      soldLast30Days: f.soldLast30Days,
      nearestExpiry: f.nearestExpiry,
      minStock: f.minStock,
      maxStock: f.maxStock,
      branches: f.branches,
    },
  }
}

const branchPageSchema = bePageSchema(z.unknown()).extend({
  branchId: z.string().nullish(),
  summary: z.object({ totalQtyOnHand: z.number() }).optional(),
})

export function toCatalogPage(raw: unknown): ProductListPage {
  const page = bePageSchema(z.unknown()).parse(raw)
  return { items: page.hits.map(toCatalogListItem), total: page.total }
}

export function toBranchProductPage(raw: unknown): ProductListPage {
  const page = branchPageSchema.parse(raw)
  return {
    items: page.hits.map(toBranchProductListItem),
    total: page.total,
    summary: page.summary ? { qtyOnHand: page.summary.totalQtyOnHand } : undefined,
    chain: page.branchId === null,
  }
}
