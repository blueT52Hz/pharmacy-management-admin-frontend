import { z } from 'zod'
import type { CreateCustomerAddressInput, CustomerAddress } from '@/api/contract'

/** Địa chỉ nhận hàng BE (`/customer/:id/address`, `/customer-address/:id`) <-> `CustomerAddress` của FE. */
export const beCustomerAddressSchema = z.object({
  id: z.string(),
  customerId: z.string(),
  label: z.string().nullish(),
  receiverName: z.string().nullish(),
  phone: z.string().nullish(),
  address: z.string(),
  province: z.string().nullish(),
  ward: z.string().nullish(),
  createdAt: z.string(),
})

export const toFeCustomerAddress = (raw: z.infer<typeof beCustomerAddressSchema>): CustomerAddress => ({
  id: raw.id,
  customerId: raw.customerId,
  label: raw.label ?? '',
  receiverName: raw.receiverName ?? '',
  phone: raw.phone ?? '',
  address: raw.address,
  province: raw.province ?? '',
  ward: raw.ward ?? '',
  createdAt: raw.createdAt,
})

/**
 * Payload tạo/sửa: gửi đủ trường. Trường phụ để trống = '' (với PUT, "không gửi" nghĩa là giữ nguyên nên phải gửi
 * '' để xoá giá trị cũ); `address` bắt buộc không rỗng (form đã kiểm).
 */
export const toBeCustomerAddressBody = (input: CreateCustomerAddressInput) => ({
  label: input.label.trim(),
  receiverName: input.receiverName.trim(),
  phone: input.phone.trim(),
  address: input.address.trim(),
  province: input.province,
  ward: input.ward.trim(),
})
