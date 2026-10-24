import { z } from 'zod'
import type { CreateSupplierGroupInput, SupplierGroup } from '@/api/contract'

/** Nhóm NCC BE (`/supplier-group`) ↔ `SupplierGroup` của FE. `note` null ↔ ''. */
export const beSupplierGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  note: z.string().nullish(),
})
export type BeSupplierGroup = z.infer<typeof beSupplierGroupSchema>

export const toFeSupplierGroup = (raw: BeSupplierGroup): SupplierGroup => ({
  id: raw.id,
  name: raw.name,
  note: raw.note ?? '',
})

/** Tạo: ghi chú trống = bỏ khỏi payload. */
export function toBeSupplierGroupCreate(input: CreateSupplierGroupInput): { name: string; note?: string } {
  const note = input.note.trim()
  return note ? { name: input.name.trim(), note } : { name: input.name.trim() }
}

/** Sửa (PATCH): ghi chú trống = `null` để BE xoá ghi chú. */
export const toBeSupplierGroupPatch = (input: CreateSupplierGroupInput): { name: string; note: string | null } => ({
  name: input.name.trim(),
  note: input.note.trim() === '' ? null : input.note.trim(),
})
