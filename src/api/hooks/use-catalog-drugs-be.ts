import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema, specialControlTypeSchema } from '@/api/contract'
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
  /** Loại kiểm soát đặc biệt 0..6 (0 = không); > 0 → hàng liên kết luôn bật cờ kiểm soát (D3). */
  specialControlType: specialControlTypeSchema.nullish(),
  /** 'MANUAL' = thuốc tự thêm ở Danh sách thuốc (hiện badge "Tự thêm"); thiếu = coi như DQG. */
  source: z.enum(['DQG', 'MANUAL']).nullish(),
  indications: z.string().nullish(),
  dosage: z.string().nullish(),
  storage: z.string().nullish(),
  /** Sản phẩm đã tạo từ thuốc này — mỗi quy cách một sản phẩm. */
  products: z
    .array(z.object({ id: z.string(), code: z.string(), name: z.string(), packagingSpec: z.string().nullish() }))
    .default([]),
  /** `packagings` = số quy cách đóng gói CSDL Dược có cho thuốc; 0 → thuốc không gửi được lên CSDL (BE thiếu thì bỏ qua). */
  _count: z.object({ packagings: z.number() }).nullish(),
})
export type BeCatalogDrug = z.infer<typeof beCatalogDrugSchema>

export const beCatalogDrugPageSchema = bePageSchema(beCatalogDrugSchema)
const pageSchema = beCatalogDrugPageSchema

/** Chi tiết thuốc (`GET /drug/:id`) đủ mọi trường form Sửa thuốc tự thêm cần (khớp `ManualDrugInput` của BE). */
export const beCatalogDrugDetailSchema = beCatalogDrugSchema.extend({
  dosageFormText: z.string().nullish(),
  contraindications: z.string().nullish(),
  sideEffects: z.string().nullish(),
  warnings: z.string().nullish(),
  interactions: z.string().nullish(),
  pregnancyLactation: z.string().nullish(),
  overdose: z.string().nullish(),
  shelfLife: z.string().nullish(),
  drugGroup: z.string().nullish(),
})
export type BeCatalogDrugDetail = z.infer<typeof beCatalogDrugDetailSchema>

/**
 * Thuốc CSDL Dược (DQG) chưa có quy cách đóng gói nào. Thuốc tự thêm (MANUAL) luôn không có quy cách và không gửi CSDL
 * nên không tính; BE chưa trả `_count` thì coi như có, không cảnh báo nhầm.
 */
export const hasNoPackaging = (drug: Pick<BeCatalogDrug, '_count' | 'source'> | undefined) =>
  drug?.source !== 'MANUAL' && drug?._count?.packagings === 0

/** Một thuốc theo id (BE); `id = null` thì không gọi. */
export function useCatalogDrugDetail(id: string | null) {
  return useQuery({
    queryKey: ['catalog-drug', id],
    enabled: id !== null,
    staleTime: 5 * 60_000,
    queryFn: async () => beCatalogDrugDetailSchema.parse((await api.get(`/drug/${id}`)).data),
  })
}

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
