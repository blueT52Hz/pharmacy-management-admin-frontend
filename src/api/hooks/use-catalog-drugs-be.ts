import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import { api } from '@/api/client'
import { useDebouncedValue } from '@/hooks/use-debounced-value'

/**
 * Thuốc trong danh mục CSDL Dược của BE (`GET /drug`) — bản sao cục bộ đồng bộ từ nguồn quốc gia, dùng chung toàn
 * chuỗi. Chỉ lấy trường form sản phẩm cần; BE trả thêm 7 cột văn bản tra cứu khác.
 */
export const beCatalogDrugSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  ingredients: z.string().nullish(),
  strength: z.string().nullish(),
  registrationNumber: z.string().nullish(),
  manufacturerName: z.string().nullish(),
  countryOfOrigin: z.string().nullish(),
  packagingSpec: z.string().nullish(),
  /** Tên đường dùng (vd "Uống") — form ghép sang danh mục đường dùng theo tên. */
  route: z.string().nullish(),
  isPrescription: z.boolean(),
  /** Loại kiểm soát đặc biệt (gây nghiện, hướng thần…); có giá trị → hàng liên kết luôn bật cờ kiểm soát (D3). */
  controlType: z.string().nullish(),
  /** 'MANUAL' = thuốc nhập tay từ tờ HDSD (hiện badge "Nhập tay"); thiếu = coi như DQG. */
  source: z.enum(['DQG', 'MANUAL']).nullish(),
  indications: z.string().nullish(),
  dosage: z.string().nullish(),
  storage: z.string().nullish(),
  /** Sản phẩm đã tạo từ thuốc này — mỗi quy cách một sản phẩm. */
  products: z
    .array(z.object({ id: z.string(), code: z.string(), name: z.string(), packagingSpec: z.string().nullish() }))
    .default([]),
})
export type BeCatalogDrug = z.infer<typeof beCatalogDrugSchema>

export const beCatalogDrugPageSchema = bePageSchema(beCatalogDrugSchema)
const pageSchema = beCatalogDrugPageSchema

/** Đúng một thuốc theo mã DQG: BE tìm "chứa" nên lọc lại đúng mã. */
export async function fetchCatalogDrugByCode(code: string): Promise<BeCatalogDrug | undefined> {
  const page = pageSchema.parse((await api.get('/drug', { params: { search: code, limit: 20 } })).data)
  return page.hits.find((drug) => drug.code === code)
}

/** Gõ tối thiểu 2 ký tự, chờ ngừng gõ 300 ms rồi mới gọi — mỗi lần một trang 20 thuốc. */
export function useCatalogDrugSearch(search: string) {
  const keyword = useDebouncedValue(search.trim(), 300)
  return useQuery({
    queryKey: ['catalog-drugs', keyword],
    enabled: keyword.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    queryFn: async () =>
      pageSchema.parse(
        (await api.get('/drug', { params: { search: keyword, status: 'ACTIVE', limit: 20 } })).data
      ).hits,
  })
}
