import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  toBranchProductPage, toCatalogPage, type ProductListPage,
} from '@/api/adapters/be-product-list-adapter'
import {
  BE_PAGE_LIMIT, CATALOG_SORT_TO_BE, toBeBranchProductParams, toBeCatalogParams, type ProductListRequest,
} from '@/api/adapters/product-list-params'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { drugPageSchema, toRequestParams } from './use-drugs'

/**
 * Đọc danh sách cho 2 màn hàng hoá:
 * - `catalog` — Danh mục hàng hoá: BE `GET /product` khi `product` thật; mock `GET /drugs` (không chi nhánh).
 * - `branch` — Hàng hoá chi nhánh: BE `GET /stock/branch-products` khi `stock` + `product` thật; mock `GET /drugs`
 *   có `branchId` (mock không có "chỉ hàng đã từng có lô", không có Toàn chuỗi — branchId null thì tồn = 0).
 * Lọc/sắp xếp/phân trang đều ở server; không đụng store mock nạp toàn bộ khi đọc BE.
 */
export type ProductListScreen = 'catalog' | 'branch'
export type ProductListSource = 'be' | 'mock'

export function productListSource(screen: ProductListScreen): ProductListSource {
  if (screen === 'catalog') return isRealDomain('product') ? 'be' : 'mock'
  return isRealDomain('stock') && isRealDomain('product') ? 'be' : 'mock'
}

/** Danh mục không lọc/sắp theo kho: bỏ NCC, tồn, chi nhánh và khoá sắp xếp theo tồn/giá vốn. */
export function withoutBranchParams(p: ProductListRequest): ProductListRequest {
  const { supplierIds: _s, stockFilter: _f, stockOp: _o, stockValue: _v, branchId: _b, ...rest } = p
  const branchSort = rest.sortBy !== undefined && !(rest.sortBy in CATALOG_SORT_TO_BE)
  return branchSort ? { ...rest, sortBy: undefined, sortDir: undefined } : rest
}

export async function fetchProductListPage(
  screen: ProductListScreen, params: ProductListRequest, branchId: string | null,
  source: ProductListSource = productListSource(screen)
): Promise<ProductListPage> {
  if (source === 'be') {
    if (screen === 'catalog') {
      return toCatalogPage((await api.get('/product', { params: toBeCatalogParams(params) })).data)
    }
    return toBranchProductPage(
      (await api.get('/stock/branch-products', { params: toBeBranchProductParams(params, branchId) })).data
    )
  }
  const mockParams = screen === 'catalog'
    ? withoutBranchParams(params)
    : { ...params, branchId: branchId ?? undefined }
  const page = drugPageSchema.parse((await api.get('/drugs', { params: toRequestParams(mockParams) })).data)
  return { items: page.items, total: page.total, summary: screen === 'branch' ? page.summary : undefined }
}

/**
 * Một trang danh sách. queryKey gồm màn + nguồn + chi nhánh + mọi tham số; tiền tố `drugs` để các mutation hàng hoá
 * (đang invalidate `['drugs']`) làm mới luôn. Giữ trang cũ khi chuyển trang/lọc (không nháy skeleton).
 */
export function useProductList(
  screen: ProductListScreen, params: ProductListRequest, branchId: string | null, enabled = true
) {
  const source = productListSource(screen)
  return useQuery({
    queryKey: ['drugs', 'list', screen, source, branchId, params],
    queryFn: () => fetchProductListPage(screen, params, branchId, source),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Trần số dòng một lần "Xuất file" (gọi lặp trang 100 dòng) — tránh kéo cả nghìn request khi không lọc. */
export const EXPORT_MAX_ROWS = 5000

export interface ExportFetchResult extends ProductListPage {
  /** true = kết quả lọc nhiều hơn EXPORT_MAX_ROWS, chỉ lấy phần đầu. */
  truncated: boolean
}

/** Tải mọi trang của kết quả lọc (tối đa `maxRows`) cho "Xuất file"; báo tiến độ sau mỗi trang. */
export async function fetchAllProductPages(
  screen: ProductListScreen,
  params: Omit<ProductListRequest, 'page' | 'pageSize'>,
  branchId: string | null,
  opts: { maxRows?: number; onProgress?: (loaded: number, total: number) => void; source?: ProductListSource } = {}
): Promise<ExportFetchResult> {
  const source = opts.source ?? productListSource(screen)
  const maxRows = opts.maxRows ?? EXPORT_MAX_ROWS
  const items: ProductListPage['items'] = []
  let total: number
  let summary: ProductListPage['summary']
  let chain: boolean | undefined
  for (let page = 1; ; page++) {
    const res = await fetchProductListPage(screen, { ...params, page, pageSize: BE_PAGE_LIMIT }, branchId, source)
    total = res.total
    summary ??= res.summary
    chain ??= res.chain
    items.push(...res.items)
    opts.onProgress?.(Math.min(items.length, total), total)
    if (res.items.length < BE_PAGE_LIMIT || items.length >= total || items.length >= maxRows) break
  }
  return { items: items.slice(0, maxRows), total, summary, chain, truncated: total > maxRows }
}
