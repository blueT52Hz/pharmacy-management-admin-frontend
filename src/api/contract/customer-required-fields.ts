import { z } from 'zod'

/** Trường KH có thể đặt bắt buộc ở Thiết lập → Khách hàng (SĐT luôn bắt buộc nên không có ở đây). */
export const CUSTOMER_REQUIRED_FIELDS = ['email', 'gender', 'birthday', 'address', 'groupId'] as const
export type CustomerRequiredField = (typeof CUSTOMER_REQUIRED_FIELDS)[number]

export const customerRequiredFieldsSchema = z.object({
  email: z.boolean(),
  gender: z.boolean(),
  birthday: z.boolean(),
  address: z.boolean(),
  groupId: z.boolean(),
})
export type CustomerRequiredFields = z.infer<typeof customerRequiredFieldsSchema>

export const NO_REQUIRED_CUSTOMER_FIELDS: CustomerRequiredFields = {
  email: false, gender: false, birthday: false, address: false, groupId: false,
}

export const CUSTOMER_REQUIRED_FIELD_LABELS: Record<CustomerRequiredField, string> = {
  email: 'Email',
  gender: 'Giới tính',
  birthday: 'Ngày sinh',
  address: 'Địa chỉ',
  groupId: 'Nhóm khách hàng',
}

type RequiredInput = { [K in CustomerRequiredField]: string | null }

/**
 * Trường bắt buộc còn trống — dùng chung cho resolver form và server.
 * "Đã nhập": chuỗi sau trim khác rỗng (Email, Địa chỉ) / khác null (Giới tính, Ngày sinh, Nhóm).
 * Địa chỉ = ô địa chỉ dòng, không ép Tỉnh/Phường.
 */
export function missingRequiredCustomerFields(
  input: RequiredInput,
  required: CustomerRequiredFields
): { path: [CustomerRequiredField]; message: string }[] {
  return CUSTOMER_REQUIRED_FIELDS.filter((f) => required[f] && !(input[f] ?? '').trim()).map((f) => ({
    path: [f],
    message: `${CUSTOMER_REQUIRED_FIELD_LABELS[f]} là bắt buộc`,
  }))
}
