import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  nationalDrugRowSchema,
  paginatedSchema,
  type DrugSourceFilter,
  type NationalDrugRow,
  type NationalSearchField,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { beCatalogDrugPageSchema, type BeCatalogDrug } from './use-catalog-drugs-be'
import { handledByCaller } from './use-rbac-invalidate'

const pageSchema = paginatedSchema(nationalDrugRowSchema)

/** `source` trống = mọi nguồn. */
export type NationalDrugsQuery = { q: string; searchField: NationalSearchField; source?: DrugSourceFilter }

/** BE nhận tối đa 100 dòng/trang. */
const BE_MAX_LIMIT = 100

/**
 * Thuốc trong danh mục CSDL Dược của BE → dòng màn tra cứu. Thuốc đã có sản phẩm thì gắn sản phẩm đầu tiên
 * (`linkedDrugId`) để cột cuối hiện "Đã có"; muốn thêm quy cách khác thì tạo từ form sản phẩm.
 */
export function toNationalDrugRow(drug: BeCatalogDrug): NationalDrugRow {
  return {
    nationalDrugId: drug.code,
    name: drug.name,
    registrationNumber: drug.registrationNumber ?? '',
    activeIngredient: drug.ingredients ?? '',
    strength: drug.strength ?? '',
    manufacturerName: drug.manufacturerName ?? undefined,
    packaging: drug.packagingSpec ?? undefined,
    countryOfOrigin: drug.countryOfOrigin ?? undefined,
    linkedDrugId: drug.products[0]?.id,
    source: drug.source ?? undefined,
    drugId: drug.id,
  }
}

/**
 * Chế độ BE (`national-drug` thật): đọc `GET /drug`. BE tìm một ô trên mã, tên, thành phần, số đăng ký nên
 * `searchField` của màn hình không dùng tới.
 */
async function fetchBePage(p: NationalDrugsQuery & { page: number; pageSize: number }) {
  const { data } = await api.get('/drug', {
    params: { search: p.q || undefined, source: p.source, page: p.page, limit: Math.min(p.pageSize, BE_MAX_LIMIT) },
  })
  const page = beCatalogDrugPageSchema.parse(data)
  return { items: page.hits.map(toNationalDrugRow), total: page.total, page: page.page, pageSize: page.limit }
}

/** Tra cứu danh mục Dược quốc gia (phân trang, chỉ đọc). */
export function useNationalDrugRows(p: NationalDrugsQuery & { page: number; pageSize: number }) {
  return useQuery({
    queryKey: ['national-drugs', p],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      isRealDomain('national-drug')
        ? fetchBePage(p)
        : pageSchema.parse((await api.get('/national-drugs', { params: p })).data),
  })
}

/** Tải TOÀN BỘ kết quả lọc (bỏ phân trang) — dùng cho "Xuất file". */
export async function fetchAllNationalDrugRows(p: NationalDrugsQuery) {
  if (isRealDomain('national-drug')) {
    const rows: NationalDrugRow[] = []
    for (let page = 1; ; page++) {
      const res = await fetchBePage({ ...p, page, pageSize: BE_MAX_LIMIT })
      rows.push(...res.items)
      if (rows.length >= res.total || res.items.length === 0) return rows
    }
  }
  const { data } = await api.get('/national-drugs', { params: { ...p, page: 1, pageSize: 100_000 } })
  return pageSchema.parse(data).items
}

const drugSyncResultSchema = z.object({
  total: z.number(),
  upserted: z.number(),
  deactivated: z.number(),
  productsUpdated: z.number(),
  syncedAt: z.string(),
})
export type DrugSyncResult = z.infer<typeof drugSyncResultSchema>

/**
 * Đồng bộ danh mục thuốc từ nguồn CSDL Dược (`POST /drug/sync`, quyền `drug:sync`). Có thể chạy vài chục giây
 * (BE giữ tối đa 120 giây). `force` chỉ gửi sau khi người dùng xác nhận lỗi 1609 (nghi nguồn trả thiếu).
 * Xong thì làm mới mọi màn đọc danh mục thuốc của BE.
 */
export function useSyncDrugCatalog() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (force: boolean) =>
      drugSyncResultSchema.parse((await api.post('/drug/sync', null, { params: force ? { force: true } : {} })).data),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['national-drugs'] }),
        qc.invalidateQueries({ queryKey: ['catalog-drugs'] }),
      ]),
    // Nút tự báo lỗi theo mã (1607/1608/1609) — tắt toast toàn cục để khỏi báo hai lần.
    onError: handledByCaller,
  })
}
