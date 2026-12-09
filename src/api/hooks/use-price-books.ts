import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { groupedPriceRowPageSchema, priceRowPageSchema, type SetGeneralPriceRequest } from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

/** Bộ lọc trang Thiết lập giá — chỉ những gì BE nhận (gửi thêm trường khác BE trả 400). */
export type PriceRowsParams = {
  /** Mã hàng đã chọn ở ô "Theo mã, tên hàng" (khớp đúng mã). */
  codes?: string[]
  /** Ô "Tìm mã hàng" / "Tìm tên hàng" dưới tiêu đề bảng (chứa, không phân biệt dấu). */
  code?: string
  name?: string
  categoryIds?: string[]
}

/** BE thật: /price-book; mock MSW: /price-books. */
const BASE = isRealDomain('price-book') ? '/price-book' : '/price-books'
export const ROWS_KEY = ['price-book-rows']
/** Tắt toast onError toàn cục — nơi gọi tự báo lỗi. */
const handledByCaller = () => {}

/** Mảng nối dấu phẩy — server split(','). Chỉ chọn đúng các trường BE nhận. */
export const toPriceRowsQuery = (p: PriceRowsParams) => ({
  codes: p.codes?.length ? p.codes.join(',') : undefined,
  code: p.code || undefined,
  name: p.name || undefined,
  categoryIds: p.categoryIds?.length ? p.categoryIds.join(',') : undefined,
})

export function useGroupedPriceRows(p: PriceRowsParams & { page: number; pageSize: number }) {
  return useQuery({
    queryKey: [...ROWS_KEY, 'grouped', p],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      groupedPriceRowPageSchema.parse(
        (await api.get(`${BASE}/grouped-rows`, { params: { ...toPriceRowsQuery(p), page: p.page, pageSize: p.pageSize } })).data
      ),
  })
}

const EXPORT_PAGE_SIZE = 500

/** Toàn bộ dòng đang lọc, lấy lần lượt từng trang — cho "Xuất file". */
export async function fetchAllPriceRows(p: PriceRowsParams) {
  const items = []
  for (let page = 1; ; page++) {
    const { data } = await api.get(`${BASE}/rows`, { params: { ...toPriceRowsQuery(p), page, pageSize: EXPORT_PAGE_SIZE } })
    const res = priceRowPageSchema.parse(data)
    items.push(...res.items)
    if (res.items.length === 0 || items.length >= res.total) return items
  }
}

/** Sửa giá chung = sửa conversions[].sellPrice → làm mới cả danh sách hàng hoá/POS. */
export function useSetGeneralPrice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: SetGeneralPriceRequest) => {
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
