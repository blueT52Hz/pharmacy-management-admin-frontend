import { z } from 'zod'
import type { CreateCustomerGroupInput, CustomerGroup } from '@/api/contract'

/** Nhóm khách BE (`/customer-group`) <-> `CustomerGroup` của FE. Nhóm thuộc một chi nhánh; `note` null <-> ''. */
export const beCustomerGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  note: z.string().nullish(),
})

export const toFeCustomerGroup = (raw: z.infer<typeof beCustomerGroupSchema>): CustomerGroup => ({
  id: raw.id,
  name: raw.name,
  note: raw.note ?? '',
})

/** Tạo: ghi chú trống = bỏ khỏi payload; `branchId` bắt buộc với tài khoản toàn chuỗi (nhân viên chi nhánh bỏ qua). */
export function toBeCustomerGroupCreate(input: CreateCustomerGroupInput, branchId?: string) {
  const note = input.note.trim()
  return { name: input.name.trim(), ...(note && { note }), ...(branchId && { branchId }) }
}

/** Sửa: ghi chú trống = `null` để BE xoá. Không đổi được chi nhánh của nhóm. */
export const toBeCustomerGroupUpdate = (input: CreateCustomerGroupInput) => ({
  name: input.name.trim(),
  note: input.note.trim() === '' ? null : input.note.trim(),
})
