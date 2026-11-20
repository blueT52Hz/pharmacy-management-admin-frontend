import { getRouteApi } from '@tanstack/react-router'
import type { PriceRowsParams } from '@/api/hooks/use-price-books'
import type { PriceBookSearch } from '../price-book-search'

const route = getRouteApi('/_authenticated/price-book/')

/** Id giả của "Bảng giá chung" trong bộ chọn (bảng thật là conversions[].sellPrice, không có id). */
export const GENERAL_BOOK_ID = 'general'

/** Bảng đang hiện cột. Không có trên URL = chỉ Bảng giá chung (mặc định KiotViet). */
export const selectedBookIds = (search: PriceBookSearch) => search.bookIds ?? [GENERAL_BOOK_ID]

/** Tham số gọi /price-books/rows (trừ phân trang) — dùng chung cho bảng, Xuất file, Thêm theo công thức. */
export function priceRowsParams(search: PriceBookSearch, branchId: string | null, seeCost = true): PriceRowsParams {
  // Không có quyền xem giá vốn: BE bỏ qua lọc theo giá vốn (D5) → không gửi, khỏi lệch với UI.
  const priceOn = seeCost && search.priceOp && search.priceCompare
  return {
    codes: search.codes,
    code: search.code?.trim() || undefined,
    name: search.name?.trim() || undefined,
    categoryIds: search.categoryIds,
    stock: search.stock,
    priceOp: priceOn ? search.priceOp : undefined,
    priceCompare: priceOn ? search.priceCompare : undefined,
    branchId: branchId ?? undefined,
    bookIds: selectedBookIds(search).filter((id) => id !== GENERAL_BOOK_ID),
  }
}

/** Đọc/ghi bộ lọc trên URL; đổi lọc đưa về trang 1. */
export function usePriceBookSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const patch = (next: Partial<PriceBookSearch>) =>
    navigate({ search: (prev: PriceBookSearch) => ({ ...prev, ...next, page: undefined }), replace: true })
  // Bỏ lọc giữ lại bảng giá đang chọn + pageSize (chọn bảng không phải là "lọc").
  const reset = () =>
    navigate({ search: (prev: PriceBookSearch) => ({ pageSize: prev.pageSize, bookIds: prev.bookIds }), replace: true })
  const activeCount = [
    search.categoryIds?.length,
    search.stock && search.stock !== 'all',
    search.priceOp && search.priceCompare,
  ].filter(Boolean).length
  return { search, patch, reset, activeCount }
}
