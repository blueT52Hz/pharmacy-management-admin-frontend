import {
  bePageSchema,
  type CreateSupplierInput,
  type Supplier,
  type SupplierListItem,
  type SupplierListPage,
} from '@/api/contract'
import {
  beSupplierSchema,
  toBeSupplierCreate,
  toBeSupplierPatch,
  toFeSupplier,
} from '@/api/adapters/be-supplier-adapter'
import { api } from '@/api/client'
import { fetchAllBePages } from './be-fetch-all-pages'
import type { SupplierListParams } from './use-suppliers'

/**
 * Gọi BE `/supplier` cho hook NCC khi domain `supplier` thật (đợt 4). Hook giữ chữ ký, kết quả được map về
 * view model FE. Tổng mua / Nợ chưa có ở đây (=0): Task 8 điền từ phiếu nhập BE khi `goods-receipt` thật.
 */

/** Sort FE (`name`, `-createdAt`) → BE (`name:asc`, `createdAt:desc`). Tổng mua/Nợ BE không có → mặc định mới nhất. */
function toBeSort(sort?: string): string {
  const desc = sort?.startsWith('-') ?? false
  const key = (desc ? sort!.slice(1) : sort) ?? 'createdAt'
  if (key !== 'code' && key !== 'name' && key !== 'createdAt') return 'createdAt:desc'
  return `${key}:${sort ? (desc ? 'desc' : 'asc') : 'desc'}`
}

/** Lọc phía BE: tìm (code/name/phone/taxCode) + trạng thái. Mặc định 'active' như mock. */
function toBeFilter(params: SupplierListParams): Record<string, string> {
  const filter: Record<string, string> = { sort: toBeSort(params.sort) }
  if (params.q?.trim()) filter.search = params.q.trim()
  const status = params.status ?? 'active'
  if (status !== 'all') filter.status = status === 'active' ? 'ACTIVE' : 'INACTIVE'
  return filter
}

/** Dòng danh sách: nhóm/người tạo/tổng mua/nợ là phần BE chưa có (UI bọc BeMissing). */
const toListItem = (raw: Parameters<typeof toFeSupplier>[0]): SupplierListItem => ({
  ...toFeSupplier(raw),
  groupName: null,
  createdByName: '',
  totalPurchase: 0,
  currentDebt: 0,
})

/** Trang NCC. `summary` = tổng của trang này (BE không có tổng toàn bộ) — UI bọc BeMissing. */
export async function beListSuppliers(params: SupplierListParams): Promise<SupplierListPage> {
  const limit = params.pageSize ?? 20
  const res = bePageSchema(beSupplierSchema).parse(
    (await api.get('/supplier', { params: { ...toBeFilter(params), page: params.page ?? 1, limit } })).data
  )
  const items = res.hits.map(toListItem)
  return {
    items,
    total: res.total,
    page: res.page,
    pageSize: res.limit,
    summary: {
      totalPurchase: items.reduce((s, i) => s + i.totalPurchase, 0),
      currentDebt: items.reduce((s, i) => s + i.currentDebt, 0),
    },
  }
}

/** Toàn bộ NCC khớp lọc — cho Xuất file. */
export async function beFetchAllSuppliers(params: SupplierListParams): Promise<SupplierListItem[]> {
  return (await fetchAllBePages('/supplier', beSupplierSchema, toBeFilter(params))).map(toListItem)
}

/** Ô chọn NCC (phiếu nhập, hàng hoá): mọi NCC khớp `q`, gồm cả đã ngừng (nơi dùng tự lọc `isActive`). */
export async function beSuppliersForPicker(q?: string): Promise<Supplier[]> {
  const params: Record<string, unknown> = { sort: 'code:asc' }
  if (q?.trim()) params.search = q.trim()
  return (await fetchAllBePages('/supplier', beSupplierSchema, params)).map(toFeSupplier)
}

export async function beCreateSupplier(input: CreateSupplierInput): Promise<Supplier> {
  return toFeSupplier(beSupplierSchema.parse((await api.post('/supplier', toBeSupplierCreate(input))).data))
}

/**
 * Sửa NCC: đọc bản hiện tại để chỉ PATCH trường đã đổi (BE xoá trường tuỳ chọn khi nhận `null`, body rỗng
 * → lỗi 1002). Không đổi gì thì không gọi PATCH, trả bản hiện tại kèm `unchanged: true` để UI báo.
 */
export async function beUpdateSupplier(
  id: string,
  input: CreateSupplierInput
): Promise<Supplier & { unchanged?: boolean }> {
  const current = toFeSupplier(beSupplierSchema.parse((await api.get(`/supplier/${id}`)).data))
  const patch = toBeSupplierPatch(input, current)
  if (!patch) return { ...current, unchanged: true }
  return toFeSupplier(beSupplierSchema.parse((await api.patch(`/supplier/${id}`, patch)).data))
}

/** Ngừng / cho phép hoạt động lại. */
export async function beSetSupplierStatus(id: string, active: boolean): Promise<Supplier> {
  const body = { status: active ? 'ACTIVE' : 'INACTIVE' }
  return toFeSupplier(beSupplierSchema.parse((await api.patch(`/supplier/${id}`, body)).data))
}

/** Xoá mềm — BE trả 1602 khi NCC đã có chứng từ kho (chỉ có thể ngừng hoạt động). */
export async function beDeleteSupplier(id: string): Promise<void> {
  await api.delete(`/supplier/${id}`)
}
