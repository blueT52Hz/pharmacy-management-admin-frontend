import type { DrugListQuery, DrugSortKey, DrugStatus, DrugType, StockFilter } from '@/api/contract'
import { toBeDosageForm } from './dosage-form-map'

/**
 * Tham số FE (`drugListQuerySchema`, giá trị enum chữ thường) → query string của 2 endpoint BE T4:
 * `GET /product` (Danh mục hàng hoá) và `GET /stock/branch-products` (Hàng hoá chi nhánh). Hợp đồng ở API-T4.md;
 * nguồn sự thật là DTO BE `ProductListFilterQuery` / `BranchProductListQuery`.
 */

/** Trần `limit` của BE (`MAX_PAGE_LIMIT`) — vượt thì BE trả 400. */
export const BE_PAGE_LIMIT = 100

export type BeQueryParams = Record<string, string | number | undefined>

/** Trang + cỡ trang FE (đếm từ 1). */
export interface ProductListRequest extends DrugListQuery {
  page?: number
  pageSize?: number
}

const STATUS_TO_BE: Record<DrugStatus, 'ACTIVE' | 'INACTIVE'> = { active: 'ACTIVE', inactive: 'INACTIVE' }
const TYPE_TO_BE: Record<DrugType, 'DRUG' | 'GOODS'> = { drug: 'DRUG', goods: 'GOODS' }

/** Tên bộ lọc tồn FE trùng BE; 'all' = không lọc (không gửi). Khai báo tường minh để lệch tên thì tsc báo. */
const STOCK_FILTER_TO_BE: Record<StockFilter, string | undefined> = {
  all: undefined,
  in_stock: 'in_stock',
  out_of_stock: 'out_of_stock',
  below_min: 'below_min',
  above_max: 'above_max',
  custom: 'custom',
}

/** Khoá sắp xếp FE → BE của Danh mục (BE `CATALOG_SORT_KEYS`). Khoá kho (tồn, giá vốn) không có ở danh mục. */
export const CATALOG_SORT_TO_BE: Partial<Record<DrugSortKey, string>> = {
  favourite: 'favourite',
  code: 'code',
  name: 'name',
  shortName: 'shortName',
  price: 'price',
  createdAt: 'createdAt',
}

/** Hàng hoá chi nhánh: thêm cột kho (BE `BRANCH_PRODUCT_SORT_KEYS`). */
const BRANCH_SORT_TO_BE: Partial<Record<DrugSortKey, string>> = {
  ...CATALOG_SORT_TO_BE,
  qtyOnHand: 'qtyOnHand',
  avgCost: 'avgCost',
  lastPurchaseCost: 'lastPurchaseCost',
  stockoutDate: 'stockoutDate',
}

const csv = (xs?: readonly (string | undefined)[]) => {
  const list = (xs ?? []).filter((x): x is string => Boolean(x))
  return list.length ? list.join(',') : undefined
}
const bool = (b?: boolean) => (b === undefined ? undefined : String(b))
const text = (s?: string) => s?.trim() || undefined

function pageParams(p: ProductListRequest): BeQueryParams {
  return { page: p.page ?? 1, limit: Math.min(Math.max(p.pageSize ?? 15, 1), BE_PAGE_LIMIT) }
}

/** Bộ lọc chung của 2 endpoint (không phụ thuộc chi nhánh). */
function commonParams(p: ProductListRequest, sortMap: Partial<Record<DrugSortKey, string>>): BeQueryParams {
  const sortBy = p.sortBy ? sortMap[p.sortBy] : undefined
  return {
    q: text(p.q),
    searchField: p.q?.trim() ? p.searchField : undefined,
    categoryIds: csv(p.categoryIds),
    dosageForms: csv(p.dosageForms?.map(toBeDosageForm)),
    statuses: csv(p.statuses?.map((s) => STATUS_TO_BE[s])),
    types: csv(p.types?.map((t) => TYPE_TO_BE[t])),
    createdFrom: p.createdFrom,
    createdTo: p.createdTo,
    locationIds: csv(p.locationIds),
    qCodeName: text(p.qCodeName),
    qBarcode: text(p.qBarcode),
    qRegistration: text(p.qRegistration),
    qLot: text(p.qLot),
    qGeneric: text(p.qGeneric),
    qManufacturer: text(p.qManufacturer),
    qNote: text(p.qNote),
    isPrescriptionOnly: bool(p.isPrescriptionOnly),
    trackLots: bool(p.trackLots),
    sortBy,
    // Luôn gửi sortDir: với `GET /product` đây cũng là tín hiệu chọn đường SQL đầy đủ (không gửi tham số lọc mới nào
    // thì BE trả hành vi cũ, thiếu đơn vị/vị trí). Không có sortBy thì BE giữ thứ tự mặc định (tạo trước đứng trước).
    sortDir: sortBy ? (p.sortDir ?? 'asc') : 'asc',
  }
}

/** `GET /product` — bỏ mọi tham số kho (NCC, tồn, chi nhánh). */
export function toBeCatalogParams(p: ProductListRequest): BeQueryParams {
  return { ...commonParams(p, CATALOG_SORT_TO_BE), ...pageParams(p) }
}

/**
 * `GET /stock/branch-products`. `branchId` null = TOÀN CHUỖI (không gửi `branchId`; BE chỉ cho ADMIN/SUPER_ADMIN,
 * PM bị ép về chi nhánh mình).
 */
export function toBeBranchProductParams(p: ProductListRequest, branchId: string | null): BeQueryParams {
  const stockFilter = p.stockFilter ? STOCK_FILTER_TO_BE[p.stockFilter] : undefined
  const custom = stockFilter === 'custom'
  // 'custom' chưa nhập số = chưa lọc (khớp cách đếm bộ lọc ở use-products-search).
  const customReady = custom && p.stockValue !== undefined
  return {
    ...commonParams(p, BRANCH_SORT_TO_BE),
    ...pageParams(p),
    branchId: branchId ?? undefined,
    supplierIds: csv(p.supplierIds),
    stockFilter: custom && !customReady ? undefined : stockFilter,
    stockOp: customReady ? (p.stockOp ?? 'lt') : undefined,
    stockValue: customReady ? p.stockValue : undefined,
  }
}
