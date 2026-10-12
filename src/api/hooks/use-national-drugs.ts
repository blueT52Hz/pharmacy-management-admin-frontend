import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { nationalDrugRowSchema, paginatedSchema, type NationalSearchField } from '@/api/contract'
import { api } from '@/api/client'

const pageSchema = paginatedSchema(nationalDrugRowSchema)

/** Tra cứu danh mục Dược quốc gia (phân trang, chỉ đọc). */
export function useNationalDrugRows(p: {
  q: string
  searchField: NationalSearchField
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['national-drugs', p],
    placeholderData: keepPreviousData,
    queryFn: async () => pageSchema.parse((await api.get('/national-drugs', { params: p })).data),
  })
}
