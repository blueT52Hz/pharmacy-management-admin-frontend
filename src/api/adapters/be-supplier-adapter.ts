import { z } from 'zod'
import type { CreateSupplierInput, Supplier, SupplierListItem } from '@/api/contract'

/**
 * Nhà cung cấp BE (`/supplier`) ↔ `Supplier` của FE. BE bỏ trường thừa (isDeleted, updatedAt…), nên schema
 * chỉ liệt kê trường FE dùng. Danh sách/chi tiết có thêm `group`, `createdByUser`, `totalPurchase`, `currentDebt`;
 * phản hồi tạo/sửa chỉ có cột thô (không có các trường kèm) nên chúng là tuỳ chọn.
 * BE `forbidNonWhitelisted`: payload ghi chỉ chứa trường trong DTO.
 */
export const beSupplierSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  phone: z.string().nullish(),
  email: z.string().nullish(),
  address: z.string().nullish(),
  taxCode: z.string().nullish(),
  contactName: z.string().nullish(),
  note: z.string().nullish(),
  companyName: z.string().nullish(),
  idNumber: z.string().nullish(),
  groupId: z.string().nullish(),
  group: z.object({ id: z.string(), name: z.string() }).nullish(),
  createdByUser: z.object({ id: z.string(), fullName: z.string() }).nullish(),
  totalPurchase: z.coerce.number().optional(),
  currentDebt: z.coerce.number().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  createdAt: z.string(),
  createdBy: z.string().nullish(),
})
export type BeSupplier = z.infer<typeof beSupplierSchema>

/** BE → FE. `createdBy` null (dữ liệu seed hệ thống) → `'be-unknown'` vì idSchema yêu cầu min 1. */
export function toFeSupplier(raw: BeSupplier): Supplier {
  return {
    id: raw.id,
    code: raw.code,
    name: raw.name,
    phone: raw.phone ?? '',
    email: raw.email ?? '',
    address: raw.address ?? '',
    contactPerson: raw.contactName ?? '',
    groupId: raw.group?.id ?? raw.groupId ?? null,
    note: raw.note ?? '',
    companyName: raw.companyName ?? '',
    taxCode: raw.taxCode ?? '',
    idNumber: raw.idNumber ?? '',
    isActive: raw.status === 'ACTIVE',
    createdAt: raw.createdAt,
    createdBy: raw.createdBy || 'be-unknown',
  }
}

/** Dòng danh sách/chi tiết: kèm nhóm, người tạo, Tổng mua, Nợ (thiếu quyền xem nợ → BE trả 0). */
export const toFeSupplierListItem = (raw: BeSupplier): SupplierListItem => ({
  ...toFeSupplier(raw),
  groupName: raw.group?.name ?? null,
  createdByName: raw.createdByUser?.fullName ?? '',
  totalPurchase: raw.totalPurchase ?? 0,
  currentDebt: raw.currentDebt ?? 0,
})

/** Mã NCC của BE: trim + IN HOA (BE cũng tự chuẩn hoá, làm trước để so trùng/hiển thị khớp). */
export const normalizeSupplierCode = (code: string) => code.trim().toUpperCase()

export interface BeSupplierCreatePayload {
  code: string
  name: string
  phone: string
  email?: string
  address?: string
  taxCode?: string
  contactName?: string
  note?: string
  groupId?: string
  companyName?: string
  idNumber?: string
}

const orOmit = (v: string) => (v.trim() === '' ? undefined : v.trim())

/** FE → BE tạo mới. Ô tuỳ chọn để trống (hoặc chưa chọn nhóm) = bỏ khỏi payload. */
export function toBeSupplierCreate(input: CreateSupplierInput): BeSupplierCreatePayload {
  const payload: BeSupplierCreatePayload = {
    code: normalizeSupplierCode(input.code),
    name: input.name.trim(),
    phone: input.phone.trim(),
  }
  const optional = {
    email: orOmit(input.email), address: orOmit(input.address), taxCode: orOmit(input.taxCode),
    contactName: orOmit(input.contactPerson), note: orOmit(input.note),
    companyName: orOmit(input.companyName), idNumber: orOmit(input.idNumber), groupId: input.groupId ?? undefined,
  }
  for (const [k, v] of Object.entries(optional)) if (v !== undefined) (payload as unknown as Record<string, string>)[k] = v
  return payload
}

/**
 * FE → BE sửa (PATCH): chỉ trường đã đổi so với `initial`. Bắt buộc (code/name/phone) gửi chuỗi đã trim;
 * tuỳ chọn để trống = `null` (BE xoá trường); bỏ nhóm = `groupId: null`. Trả `null` khi không đổi gì →
 * caller báo "Không có thay đổi".
 */
export function toBeSupplierPatch(input: CreateSupplierInput, initial: Supplier): Record<string, string | null> | null {
  const patch: Record<string, string | null> = {}
  const code = normalizeSupplierCode(input.code)
  if (code && code !== initial.code) patch.code = code
  if (input.name.trim() !== initial.name) patch.name = input.name.trim()
  if (input.phone.trim() !== initial.phone) patch.phone = input.phone.trim()
  const optional: [string, string, string][] = [
    ['email', input.email, initial.email], ['address', input.address, initial.address],
    ['taxCode', input.taxCode, initial.taxCode], ['contactName', input.contactPerson, initial.contactPerson],
    ['note', input.note, initial.note], ['companyName', input.companyName, initial.companyName],
    ['idNumber', input.idNumber, initial.idNumber],
  ]
  for (const [key, next, prev] of optional) {
    if (next.trim() !== prev) patch[key] = next.trim() === '' ? null : next.trim()
  }
  if ((input.groupId ?? null) !== initial.groupId) patch.groupId = input.groupId ?? null
  return Object.keys(patch).length > 0 ? patch : null
}
