import { z } from 'zod'
import {
  createManufacturerSchema, type CreateManufacturerInput, type Manufacturer,
  type UpdateManufacturerInput,
} from '@/api/contract'

const { name, country } = createManufacturerSchema.shape

/**
 * Form dùng chuỗi rỗng cho ô trống; khi gửi mới đổi thành bỏ trường (tạo) hoặc `null` (sửa).
 * Mã là tuỳ chọn: rỗng thì bỏ qua, có giá trị thì phải đúng luật của BE.
 */
export const manufacturerFormSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .max(30, 'Mã tối đa 30 ký tự')
    .refine(
      (v) => v === '' || /^[A-Z0-9_-]+$/.test(v),
      'Mã chỉ gồm chữ không dấu, chữ số, gạch ngang và gạch dưới'
    ),
  name,
  // `country` của contract là optional — ở form luôn là chuỗi (có thể rỗng).
  country: country.unwrap(),
  address: z.string().trim(),
  note: z.string().trim(),
})
export type ManufacturerFormValues = z.infer<typeof manufacturerFormSchema>

export const toFormValues = (m?: Manufacturer): ManufacturerFormValues => ({
  code: m?.code ?? '',
  name: m?.name ?? '',
  country: m?.country ?? '',
  address: m?.address ?? '',
  note: m?.note ?? '',
})

export const toCreateInput = (v: ManufacturerFormValues): CreateManufacturerInput => ({
  code: v.code || undefined,
  name: v.name,
  country: v.country || undefined,
  address: v.address || undefined,
  note: v.note || undefined,
})

/**
 * Chỉ gửi trường đã đổi (BE từ chối body rỗng — caller kiểm `{}` để khỏi gọi API).
 * Xoá trắng mã / quốc gia / địa chỉ / ghi chú → `null` để BE xoá giá trị cũ.
 */
export function toUpdateInput(
  v: ManufacturerFormValues,
  initial: ManufacturerFormValues
): UpdateManufacturerInput {
  const input: UpdateManufacturerInput = {}
  if (v.code !== initial.code) input.code = v.code || null
  if (v.name !== initial.name) input.name = v.name
  if (v.country !== initial.country) input.country = v.country || null
  if (v.address !== initial.address) input.address = v.address || null
  if (v.note !== initial.note) input.note = v.note || null
  return input
}
