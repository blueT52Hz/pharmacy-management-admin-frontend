import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  nationalDrugRowSchema,
  paginatedSchema,
  type DrugSourceFilter,
  type LeafletLevel,
  type NationalDrugRow,
  type NationalSearchField,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { beCatalogDrugPageSchema, type BeCatalogDrug } from './use-catalog-drugs-be'

const pageSchema = paginatedSchema(nationalDrugRowSchema)

/** `source` trống = mọi nguồn. */
export type NationalDrugsQuery = {
  q: string
  searchField: NationalSearchField
  source?: DrugSourceFilter
  /** true = xếp thuốc đã có HDSD lên đầu (BE `leafletPriority`); false/trống = không gửi. */
  leafletPriority?: boolean
  /** Chỉ giữ thuốc thuộc các cấp độ này; trống = tất cả. */
  leafletLevels?: LeafletLevel[]
}

/** Tên các đơn vị tính nối ' > ' theo position; không có đơn vị → undefined. */
export function joinUnitNames(units: { position: number; name: string }[]): string | undefined {
  const names = [...units].sort((a, b) => a.position - b.position).map((u) => u.name.trim()).filter(Boolean)
  return names.length ? names.join(' > ') : undefined
}

/** Query string của `GET /drug` cho màn danh mục (chỉ gửi tham số HDSD khi có giá trị). */
export function buildBeDrugParams(p: NationalDrugsQuery & { page: number; pageSize: number }) {
  return {
    search: p.q || undefined,
    source: p.source,
    leafletPriority: p.leafletPriority ? true : undefined,
    leafletLevels: p.leafletLevels?.length ? p.leafletLevels.join(',') : undefined,
    page: p.page,
    limit: Math.min(p.pageSize, BE_MAX_LIMIT),
  }
}

/** Handler mock đọc `leafletLevels` dạng chuỗi nối dấu phẩy, giống BE. */
function mockParams<T extends NationalDrugsQuery>(p: T) {
  return { ...p, leafletPriority: p.leafletPriority ? true : undefined, leafletLevels: p.leafletLevels?.join(',') || undefined }
}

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
    unitName: joinUnitNames(drug.units),
    packaging: drug.leafletPackagingSpec || undefined,
    countryOfOrigin: drug.countryOfOrigin ?? undefined,
    linkedDrugId: drug.products[0]?.id,
    source: drug.source ?? undefined,
    drugId: drug.id,
    specialControlType: drug.specialControlType ?? undefined,
    leafletLevel: drug.leafletLevel,
  }
}

/**
 * Chế độ BE (`national-drug` thật): đọc `GET /drug`. BE tìm một ô trên mã, tên, thành phần, số đăng ký nên
 * `searchField` của màn hình không dùng tới.
 */
async function fetchBePage(p: NationalDrugsQuery & { page: number; pageSize: number }) {
  const { data } = await api.get('/drug', { params: buildBeDrugParams(p) })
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
        : pageSchema.parse((await api.get('/national-drugs', { params: mockParams(p) })).data),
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
  const { data } = await api.get('/national-drugs', { params: mockParams({ ...p, page: 1, pageSize: 100_000 }) })
  return pageSchema.parse(data).items
}
