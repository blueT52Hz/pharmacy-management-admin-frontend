import { z } from 'zod'
import {
  createUnitSchema, type CreateUnitInput, type Unit, type UpdateUnitInput,
} from '@/api/contract'

const { code, name } = createUnitSchema.shape

/** Form dùng chuỗi rỗng cho ô ghi chú trống; khi gửi mới đổi thành bỏ trường (tạo) hoặc `null` (sửa). */
export const unitFormSchema = z.object({
  code,
  name,
  note: z.string().trim(),
})
export type UnitFormValues = z.infer<typeof unitFormSchema>

export const toFormValues = (u?: Unit): UnitFormValues => ({
  code: u?.code ?? '',
  name: u?.name ?? '',
  note: u?.note ?? '',
})

export const toCreateInput = (v: UnitFormValues): CreateUnitInput => ({
  code: v.code,
  name: v.name,
  note: v.note || undefined,
})

/**
 * Chỉ gửi trường đã đổi (BE từ chối body rỗng — caller kiểm `{}` để khỏi gọi API).
 * Xoá trắng ghi chú → `null` để BE xoá giá trị cũ.
 */
export function toUpdateInput(v: UnitFormValues, initial: UnitFormValues): UpdateUnitInput {
  const input: UpdateUnitInput = {}
  if (v.code !== initial.code) input.code = v.code
  if (v.name !== initial.name) input.name = v.name
  if (v.note !== initial.note) input.note = v.note || null
  return input
}

/** "Hộp 5 vỉ" → "HOP5VI": gợi ý mã (bỏ dấu, chỉ chữ/số), người dùng vẫn sửa được. */
export const suggestUnitCode = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 20)
