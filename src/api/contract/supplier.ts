import { z } from 'zod'
import { idSchema } from './common'
import { goodsReceiptStatusSchema } from './goods-receipt'

/** Nhà cung cấp — trường như form KiotViet; chỉ Tên bắt buộc. */
export const supplierSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  name: z.string().min(1, 'Thiếu tên nhà cung cấp'),
  phone: z.string(),
  email: z.string(),
  address: z.string(),
  contactPerson: z.string(),
  groupId: idSchema.nullable(),
  note: z.string(),
  /** Thông tin xuất hoá đơn. */
  companyName: z.string(),
  taxCode: z.string(),
  idNumber: z.string(),
  isActive: z.boolean(),
  createdAt: z.string(),
  createdBy: idSchema,
})
export type Supplier = z.infer<typeof supplierSchema>

const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`)

/** Ô nhập. `code` rỗng = server tự sinh (tạo) / giữ mã cũ (sửa). */
export const createSupplierSchema = z.object({
  code: text(20),
  name: z.string().trim().min(1, 'Thiếu tên nhà cung cấp').max(200, 'Tối đa 200 ký tự'),
  phone: text(20),
  // Cắt khoảng trắng trước khi kiểm: " a@b.com " hợp lệ, chỉ dấu cách = để trống.
  email: z.string().trim().pipe(z.union([z.literal(''), z.email('Email không hợp lệ')])),
  address: text(300),
  contactPerson: text(100),
  groupId: idSchema.nullable(),
  note: text(500),
  companyName: text(200),
  taxCode: text(20),
  idNumber: text(20),
})
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>

export const supplierSortSchema = z.enum(['code', 'name', 'totalPurchase', 'currentDebt', 'createdAt'])
export type SupplierSort = z.infer<typeof supplierSortSchema>

/** Dòng danh sách: NCC + tên nhóm, tên người tạo, Tổng mua, Nợ cần trả hiện tại (0 nếu thiếu quyền xem nợ). */
export const supplierListItemSchema = supplierSchema.extend({
  groupName: z.string().nullable(),
  createdByName: z.string(),
  totalPurchase: z.number(),
  currentDebt: z.number(),
})
export type SupplierListItem = z.infer<typeof supplierListItemSchema>

export const supplierListPageSchema = z.object({
  items: z.array(supplierListItemSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  /** Tổng trên MỌI dòng khớp lọc — dòng tổng đầu bảng. */
  summary: z.object({ totalPurchase: z.number(), currentDebt: z.number() }),
})
export type SupplierListPage = z.infer<typeof supplierListPageSchema>

/** Một phiếu nhập trong tab "Lịch sử nhập hàng". */
export const supplierReceiptItemSchema = z.object({
  id: idSchema,
  code: z.string(),
  receiptDate: z.string(),
  /** Thời gian hiển thị (KiotViet có giờ): lúc xác nhận nếu có, không thì ngày nhập. */
  at: z.string(),
  branchName: z.string(),
  createdByName: z.string(),
  totalAmount: z.number(),
  status: goodsReceiptStatusSchema,
})
export type SupplierReceiptItem = z.infer<typeof supplierReceiptItemSchema>

export const supplierReceiptPageSchema = z.object({
  items: z.array(supplierReceiptItemSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})
