import { z } from 'zod'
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
  toFeSupplierListItem,
} from '@/api/adapters/be-supplier-adapter'
import { api } from '@/api/client'
import { fetchAllBePages } from './be-fetch-all-pages'
import type { SupplierListParams } from './use-suppliers'

/**
 * Gọi BE `/supplier` cho hook NCC khi domain `supplier` thật. Hook giữ chữ ký, kết quả được map về view
 * model FE. Nhóm, người tạo, Tổng mua, Nợ và dòng tổng (`summary`, trên MỌI dòng khớp lọc) do BE gom bằng SQL.
 */

const SORTABLE = new Set(['code', 'name', 'totalPurchase', 'currentDebt', 'createdAt'])

/** Sort FE (`name`, `-createdAt`) → BE (`name:asc`, `createdAt:desc`). Không có / khoá lạ → mới nhất trước. */
function toBeSort(sort?: string): string {
  const desc = sort?.startsWith('-') ?? false
  const key = (desc ? sort!.slice(1) : sort) ?? 'createdAt'
  if (!SORTABLE.has(key)) return 'createdAt:desc'
  return `${key}:${sort ? (desc ? 'desc' : 'asc') : 'desc'}`
}

/** Lọc phía BE: tìm, trạng thái (mặc định 'active' như mock), nhóm, ghi chú, khoảng Tổng mua/Nợ/ngày. */
function toBeFilter(params: SupplierListParams): Record<string, string | number> {
  const filter: Record<string, string | number> = { sort: toBeSort(params.sort) }
  if (params.q?.trim()) filter.search = params.q.trim()
  if (params.note?.trim()) filter.note = params.note.trim()
  if (params.groupId) filter.groupId = params.groupId
  const status = params.status ?? 'active'
  if (status !== 'all') filter.status = status === 'active' ? 'ACTIVE' : 'INACTIVE'
  const ranges = {
    purchaseMin: params.purchaseMin, purchaseMax: params.purchaseMax,
    debtMin: params.debtMin, debtMax: params.debtMax, fromDate: params.from, toDate: params.to,
  }
  for (const [k, v] of Object.entries(ranges)) if (v !== undefined && v !== '') filter[k] = v
  return filter
}

const beSupplierPageSchema = bePageSchema(beSupplierSchema).extend({
  summary: z.object({ totalPurchase: z.coerce.number(), currentDebt: z.coerce.number() }),
})

/** Trang NCC; `summary` = tổng toàn bộ NCC khớp lọc (BE gom). */
export async function beListSuppliers(params: SupplierListParams): Promise<SupplierListPage> {
  const limit = params.pageSize ?? 20
  const res = beSupplierPageSchema.parse(
    (await api.get('/supplier', { params: { ...toBeFilter(params), page: params.page ?? 1, limit } })).data
  )
  return { items: res.hits.map(toFeSupplierListItem), total: res.total, page: res.page, pageSize: res.limit, summary: res.summary }
}

/** Toàn bộ NCC khớp lọc — cho Xuất file. */
export async function beFetchAllSuppliers(params: SupplierListParams): Promise<SupplierListItem[]> {
  return (await fetchAllBePages('/supplier', beSupplierSchema, toBeFilter(params))).map(toFeSupplierListItem)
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
