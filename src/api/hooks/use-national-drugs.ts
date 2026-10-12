import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { nationalDrugRowSchema, paginatedSchema, type NationalSearchField } from '@/api/contract'
import { api } from '@/api/client'

const pageSchema = paginatedSchema(nationalDrugRowSchema)

export type NationalDrugsQuery = { q: string; searchField: NationalSearchField }

/** Tra cứu danh mục Dược quốc gia (phân trang, chỉ đọc). */
export function useNationalDrugRows(p: NationalDrugsQuery & { page: number; pageSize: number }) {
  return useQuery({
    queryKey: ['national-drugs', p],
    placeholderData: keepPreviousData,
    queryFn: async () => pageSchema.parse((await api.get('/national-drugs', { params: p })).data),
  })
}

/** Tải TOÀN BỘ kết quả lọc (bỏ phân trang) — dùng cho "Xuất file". */
export async function fetchAllNationalDrugRows(p: NationalDrugsQuery) {
  const { data } = await api.get('/national-drugs', { params: { ...p, page: 1, pageSize: 100_000 } })
  return pageSchema.parse(data).items
}
