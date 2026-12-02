import { z } from 'zod'
import { VN_PROVINCES } from '@/lib/vn-provinces'
import { idSchema } from './common'
import { salesOrderStatusSchema } from './sales-order'
import { normalizeVnPhone } from '@/api/adapters/be-order-payload'

export const customerGenderSchema = z.enum(['male', 'female'])
export type CustomerGender = z.infer<typeof customerGenderSchema>
export const customerTypeSchema = z.enum(['individual', 'company'])
export type CustomerType = z.infer<typeof customerTypeSchema>
export const CUSTOMER_GENDER_LABELS: Record<CustomerGender, string> = { male: 'Nam', female: 'Nữ' }
export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = { individual: 'Cá nhân', company: 'Công ty' }

/**
 * Khách hàng - hồ sơ dùng chung toàn chuỗi (pool). `groupId` và `note` là của CHI NHÁNH đang xem (null = chưa có
 * hoặc đang xem toàn chuỗi). Không còn `branchId`: khách không thuộc riêng chi nhánh nào.
 */
export const customerSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  name: z.string().min(1, 'Thiếu tên khách hàng'),
  // SĐT là khoá tra cứu toàn chuỗi, duy nhất. (Khách chưa liên kết chi nhánh chỉ lộ id/mã/tên/SĐT/trạng thái.)
  phone: z.string(),
  email: z.string(),
  /** YYYY-MM-DD */
  birthday: z.string().nullable(),
  gender: customerGenderSchema.nullable(),
  address: z.string(),
  ward: z.string(),
  /** Một trong VN_PROVINCES, '' = chưa có. */
  province: z.string(),
  groupId: idSchema.nullable(),
  note: z.string().nullable(),
  /** Thông tin xuất hoá đơn. */
  type: customerTypeSchema,
  companyName: z.string(),
  taxCode: z.string(),
  idNumber: z.string(),
  isActive: z.boolean(),
  createdAt: z.string(),
  createdBy: idSchema,
})
export type Customer = z.infer<typeof customerSchema>

const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`)
export const provinceInputSchema = z.union([z.literal(''), z.enum(VN_PROVINCES)])

/** Ô nhập. `code` rỗng = server tự sinh (tạo) / giữ mã cũ (sửa). SĐT luôn bắt buộc. */
export const createCustomerSchema = z.object({
  code: text(20),
  name: z.string().trim().min(1, 'Thiếu tên khách hàng').max(200, 'Tối đa 200 ký tự'),
  phone: text(20)
    .min(1, 'Thiếu số điện thoại')
    .refine((v) => normalizeVnPhone(v) !== null, 'Số điện thoại không hợp lệ'),
  email: z.string().trim().pipe(z.union([z.literal(''), z.email('Email không hợp lệ')])),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh không hợp lệ').nullable(),
  gender: customerGenderSchema.nullable(),
  address: text(300),
  ward: text(100),
  province: provinceInputSchema,
  groupId: idSchema.nullable(),
  note: text(500),
  type: customerTypeSchema,
  companyName: text(200),
  taxCode: text(20),
  idNumber: text(20),
  /** Chỉ khi TẠO bởi tài khoản toàn chuỗi: chi nhánh sẽ liên kết khách. Nhân viên chi nhánh để trống. */
  branchId: z.string().optional(),
})
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>

export const customerSortSchema = z.enum(['code', 'name', 'totalSales', 'createdAt'])
export type CustomerSort = z.infer<typeof customerSortSchema>

/** Dòng danh sách: KH + tên nhóm, người tạo, số liệu bán hàng (server tính). */
export const customerListItemSchema = customerSchema.extend({
  groupName: z.string().nullable(),
  createdByName: z.string(),
  totalSales: z.number(),
  /** Tổng bán trừ trả hàng — chưa có trả hàng bán nên = totalSales. */
  totalSalesNet: z.number(),
  lastTransactionAt: z.string().nullable(),
})
export type CustomerListItem = z.infer<typeof customerListItemSchema>

export const customerListPageSchema = z.object({
  items: z.array(customerListItemSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  /** Tổng trên MỌI dòng khớp lọc — dòng tổng đầu bảng. */
  summary: z.object({ totalSales: z.number(), totalSalesNet: z.number() }),
})
export type CustomerListPage = z.infer<typeof customerListPageSchema>

/** Một hoá đơn trong tab "Lịch sử bán hàng". */
export const customerOrderItemSchema = z.object({
  id: idSchema,
  code: z.string(),
  soldAt: z.string(),
  branchName: z.string(),
  createdByName: z.string(),
  total: z.number(),
  status: salesOrderStatusSchema,
})
export type CustomerOrderItem = z.infer<typeof customerOrderItemSchema>

export const customerOrderPageSchema = z.object({
  items: z.array(customerOrderItemSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})
export type CustomerOrderPage = z.infer<typeof customerOrderPageSchema>
