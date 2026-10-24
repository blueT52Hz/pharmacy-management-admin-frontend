import { z } from 'zod'
import {
  createBranchSchema, type Branch, type CreateBranchInput, type UpdateBranchInput,
} from '@/api/contract'

const { code, name, phone, address } = createBranchSchema.shape

/** Form dùng chuỗi rỗng cho ô trống; khi gửi mới đổi thành bỏ trường (tạo) hoặc `null` (sửa). */
export const branchFormSchema = z.object({
  code,
  name,
  phone,
  address,
  email: z
    .string()
    .trim()
    .max(150, 'Email tối đa 150 ký tự')
    .refine((v) => v === '' || z.email().safeParse(v).success, 'Email không đúng định dạng'),
  openingHours: z.string().trim().max(100, 'Giờ mở cửa tối đa 100 ký tự'),
})
export type BranchFormValues = z.infer<typeof branchFormSchema>

export const toFormValues = (b?: Branch): BranchFormValues => ({
  code: b?.code ?? '',
  name: b?.name ?? '',
  phone: b?.phone ?? '',
  address: b?.address ?? '',
  email: b?.email ?? '',
  openingHours: b?.openingHours ?? '',
})

export const toCreateInput = (v: BranchFormValues): CreateBranchInput => ({
  code: v.code,
  name: v.name,
  phone: v.phone,
  address: v.address,
  email: v.email || undefined,
  openingHours: v.openingHours || undefined,
})

/**
 * Chỉ gửi trường đã đổi (BE từ chối body rỗng — caller kiểm `{}` để khỏi gọi API).
 * Xoá trắng email / giờ mở cửa → `null` để BE xoá giá trị cũ.
 */
export function toUpdateInput(v: BranchFormValues, initial: BranchFormValues): UpdateBranchInput {
  const input: UpdateBranchInput = {}
  if (v.code !== initial.code) input.code = v.code
  if (v.name !== initial.name) input.name = v.name
  if (v.phone !== initial.phone) input.phone = v.phone
  if (v.address !== initial.address) input.address = v.address
  if (v.email !== initial.email) input.email = v.email || null
  if (v.openingHours !== initial.openingHours) input.openingHours = v.openingHours || null
  return input
}
