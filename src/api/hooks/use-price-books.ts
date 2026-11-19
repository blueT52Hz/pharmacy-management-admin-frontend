import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  applicablePriceBookSchema, paginatedSchema, priceBookSchema, priceRowSchema,
  type PriceBookInput, type PriceCompareBase, type PriceCompareOp, type PriceStockFilter,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

export type PriceRowsParams = {
  /** Mã hàng đã chọn ở ô "Theo mã, tên hàng" (khớp đúng mã). */
  codes?: string[]
  /** Ô "Tìm mã hàng" / "Tìm tên hàng" dưới tiêu đề bảng (chứa, không phân biệt dấu). */
  code?: string
  name?: string
  categoryIds?: string[]
  stock?: PriceStockFilter
  priceOp?: PriceCompareOp
  priceCompare?: PriceCompareBase
  branchId?: string
  bookIds: string[]
}

/** BE thật: /price-book; mock MSW: /price-books. */
const BASE = isRealDomain('price-book') ? '/price-book' : '/price-books'
const BOOKS_KEY = ['price-books']
const ROWS_KEY = ['price-book-rows']
const rowPageSchema = paginatedSchema(priceRowSchema)
/** Tắt toast onError toàn cục — nơi gọi tự báo lỗi. */
const handledByCaller = () => {}

/** Mảng nối dấu phẩy — server split(','). */
const toQuery = (p: PriceRowsParams) => ({
  ...p,
  codes: p.codes?.length ? p.codes.join(',') : undefined,
  categoryIds: p.categoryIds?.length ? p.categoryIds.join(',') : undefined,
  bookIds: p.bookIds.length ? p.bookIds.join(',') : undefined,
})

export function usePriceBooks() {
  return useQuery({
    queryKey: BOOKS_KEY,
    queryFn: async () => z.array(priceBookSchema).parse((await api.get(`${BASE}`)).data),
  })
}

export function usePriceRows(p: PriceRowsParams & { page: number; pageSize: number }) {
  return useQuery({
    queryKey: [...ROWS_KEY, p],
    placeholderData: keepPreviousData,
    queryFn: async () => rowPageSchema.parse((await api.get(`${BASE}/rows`, { params: toQuery(p) })).data),
  })
}

/** Toàn bộ dòng đang lọc (bỏ phân trang) — cho "Xuất file". */
export async function fetchAllPriceRows(p: PriceRowsParams) {
  const { data } = await api.get(`${BASE}/rows`, { params: { ...toQuery(p), page: 1, pageSize: 100_000 } })
  return rowPageSchema.parse(data).items
}

/** Người bán chọn được ở tab "Phạm vi áp dụng" (chỉ id + tên; cần quyền price-book:update). */
export function usePriceBookSellers() {
  return useQuery({
    queryKey: [...BOOKS_KEY, 'sellers'],
    queryFn: async () =>
      z.array(z.object({ id: z.string(), fullName: z.string() })).parse((await api.get(`${BASE}/sellers`)).data),
  })
}

/** Bảng giá POS được dùng ở chi nhánh này (server lọc theo người đăng nhập + hiệu lực). */
export function useApplicablePriceBooks(branchId: string | null) {
  return useQuery({
    queryKey: [...BOOKS_KEY, 'applicable', branchId],
    enabled: !!branchId,
    queryFn: async () =>
      z.array(applicablePriceBookSchema).parse((await api.get(`${BASE}/applicable`, { params: { branchId } })).data),
  })
}

function useInvalidatePrices() {
  const qc = useQueryClient()
  return () =>
    Promise.all([qc.invalidateQueries({ queryKey: BOOKS_KEY }), qc.invalidateQueries({ queryKey: ROWS_KEY })])
}

export function useCreatePriceBook() {
  const invalidate = useInvalidatePrices()
  return useMutation({
    mutationFn: async (input: PriceBookInput) => priceBookSchema.parse((await api.post(`${BASE}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdatePriceBook() {
  const invalidate = useInvalidatePrices()
  return useMutation({
    mutationFn: async ({ id, input, branchId }: { id: string; input: PriceBookInput; branchId?: string }) =>
      priceBookSchema.parse((await api.put(`${BASE}/${id}`, input, { params: { branchId } })).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeletePriceBook() {
  const invalidate = useInvalidatePrices()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${BASE}/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Sửa giá chung = sửa conversions[].sellPrice → làm mới cả danh sách hàng hoá/POS. */
export function useSetGeneralPrice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { drugId: string; unitId: string; price: number }) => {
      await api.put(`${BASE}/general-price`, input)
    },
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ROWS_KEY }),
        qc.invalidateQueries({ queryKey: ['drugs'] }),
        qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      ]),
    onError: handledByCaller,
  })
}

export function useSetBookItem() {
  const invalidate = useInvalidatePrices()
  return useMutation({
    mutationFn: async ({ bookId, ...input }: { bookId: string; drugId: string; unitId: string; price: number | null }) => {
      await api.put(`${BASE}/${bookId}/items`, input)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useApplyPriceBookFormula() {
  const invalidate = useInvalidatePrices()
  return useMutation({
    mutationFn: async ({ bookId, params }: { bookId: string; params: PriceRowsParams }) =>
      // BE 19/11 (D1): `skipped` = dòng bỏ qua vì chưa biết giá gốc / giá tính ra ≤ 0 (giữ giá cũ). Mock không trả → 0.
      z.object({ count: z.number(), skipped: z.number().default(0) }).parse((await api.post(`${BASE}/${bookId}/apply-formula`, toQuery(params))).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
