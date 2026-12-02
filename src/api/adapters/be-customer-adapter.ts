import { z } from 'zod'
import type { CreateCustomerInput, Customer, CustomerListItem, CustomerOrderItem } from '@/api/contract'
import { normalizeVnPhone } from './be-order-payload'

/**
 * Khách hàng BE (`/customer`) <-> `Customer` của FE. BE trả dạng phẳng, enum chữ thường, ô trống là chuỗi rỗng.
 * Khách CHƯA liên kết chi nhánh (tra trọn SĐT ở POS, `linkedToBranch: false`) chỉ có id/mã/tên/SĐT/trạng thái nên
 * mọi trường còn lại để tuỳ chọn. `groupId`/`groupName`/`note` là của chi nhánh đang xem.
 * BE `forbidNonWhitelisted`: payload ghi chỉ chứa trường có trong DTO.
 */
export const beCustomerSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  phone: z.string(),
  email: z.string().nullish(),
  birthday: z.string().nullish(),
  gender: z.enum(['male', 'female']).nullish(),
  address: z.string().nullish(),
  ward: z.string().nullish(),
  province: z.string().nullish(),
  groupId: z.string().nullish(),
  groupName: z.string().nullish(),
  note: z.string().nullish(),
  type: z.enum(['individual', 'company']).nullish(),
  companyName: z.string().nullish(),
  taxCode: z.string().nullish(),
  idNumber: z.string().nullish(),
  isActive: z.boolean(),
  createdAt: z.string().nullish(),
  createdBy: z.string().nullish(),
  createdByName: z.string().nullish(),
  // Chỉ có ở dạng dòng danh sách / chi tiết.
  totalSales: z.coerce.number().optional(),
  totalSalesNet: z.coerce.number().optional(),
  lastTransactionAt: z.string().nullish(),
})
export type BeCustomer = z.infer<typeof beCustomerSchema>

/** Trang danh sách: `items` + `summary` (tổng trên MỌI dòng khớp lọc, BE gom bằng SQL). */
export const beCustomerPageSchema = z.object({
  items: z.array(beCustomerSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  summary: z.object({ totalSales: z.coerce.number(), totalSalesNet: z.coerce.number() }),
})

/** `GET /customer/lookup`: khách khớp trọn SĐT trong pool chung (hoặc null) + cờ đã liên kết chi nhánh chưa. */
export const beCustomerLookupSchema = z.object({
  customer: beCustomerSchema.nullable(),
  linkedToBranch: z.boolean(),
})

/** BE -> FE. `createdBy` null (dữ liệu hệ thống / khách bị che) -> 'be-unknown' vì idSchema yêu cầu min 1. */
export function toFeCustomer(raw: BeCustomer): Customer {
  return {
    id: raw.id,
    code: raw.code,
    name: raw.name,
    phone: raw.phone,
    email: raw.email ?? '',
    birthday: raw.birthday || null,
    gender: raw.gender ?? null,
    address: raw.address ?? '',
    ward: raw.ward ?? '',
    province: raw.province ?? '',
    groupId: raw.groupId ?? null,
    note: raw.note ?? null,
    type: raw.type ?? 'individual',
    companyName: raw.companyName ?? '',
    taxCode: raw.taxCode ?? '',
    idNumber: raw.idNumber ?? '',
    isActive: raw.isActive,
    createdAt: raw.createdAt ?? '',
    createdBy: raw.createdBy || 'be-unknown',
  }
}

/** Dòng danh sách / chi tiết: kèm tên nhóm, người tạo, số liệu bán hàng. */
export const toFeCustomerListItem = (raw: BeCustomer): CustomerListItem => ({
  ...toFeCustomer(raw),
  groupName: raw.groupName ?? null,
  createdByName: raw.createdByName ?? '',
  totalSales: raw.totalSales ?? 0,
  totalSalesNet: raw.totalSalesNet ?? raw.totalSales ?? 0,
  lastTransactionAt: raw.lastTransactionAt ?? null,
})

/** Đơn của khách (tab Lịch sử bán): `status` là OrderStatus gốc của BE, FE tự map. */
export const beCustomerOrderPageSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    code: z.string(),
    soldAt: z.string(),
    branchName: z.string().nullish(),
    createdByName: z.string().nullish(),
    total: z.coerce.number(),
    status: z.string(),
  })),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

/** PENDING -> nháp, COMPLETED -> hoàn tất; mọi trạng thái còn lại (đã huỷ...) -> đã huỷ. */
const toFeOrderStatus = (s: string): CustomerOrderItem['status'] =>
  s === 'PENDING' ? 'draft' : s === 'COMPLETED' ? 'completed' : 'voided'

export const toFeCustomerOrders = (page: z.infer<typeof beCustomerOrderPageSchema>) => ({
  ...page,
  items: page.items.map((o): CustomerOrderItem => ({
    id: o.id,
    code: o.code,
    soldAt: o.soldAt,
    branchName: o.branchName ?? '',
    createdByName: o.createdByName ?? '',
    total: o.total,
    status: toFeOrderStatus(o.status),
  })),
})

/** SĐT về dạng chuẩn `0xxxxxxxxx` (BE cũng chuẩn hoá); không nhận ra thì gửi nguyên để BE báo lỗi. */
const phoneOf = (raw: string) => normalizeVnPhone(raw) ?? raw.trim()
/** Mã KH của BE: trim + IN HOA; rỗng = không gửi (BE tự sinh khi tạo / giữ mã cũ khi sửa). */
const codeOf = (raw: string) => raw.trim().toUpperCase() || undefined
const orNull = (v: string) => (v.trim() === '' ? null : v.trim())
const orOmit = (v: string) => (v.trim() === '' ? undefined : v.trim())

/**
 * FE -> BE tạo mới (`POST /customer`). Ô tuỳ chọn để trống = bỏ khỏi payload. KHÔNG có `groupId`/`note` (lưu riêng
 * qua `branch-profile`); `branchId` chỉ gửi khi form có chọn (tài khoản toàn chuỗi).
 */
export function toBeCustomerCreate(input: CreateCustomerInput) {
  const payload = {
    code: codeOf(input.code),
    name: input.name.trim(),
    phone: phoneOf(input.phone),
    email: orOmit(input.email),
    birthday: input.birthday ?? undefined,
    gender: input.gender ?? undefined,
    address: orOmit(input.address),
    ward: orOmit(input.ward),
    province: orOmit(input.province),
    type: input.type,
    companyName: orOmit(input.companyName),
    taxCode: orOmit(input.taxCode),
    idNumber: orOmit(input.idNumber),
    branchId: input.branchId || undefined,
  }
  // Bỏ khoá undefined để body gọn (JSON bỏ qua undefined, nhưng test/log dễ đọc hơn).
  return Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined))
}

/**
 * FE -> BE sửa (`PUT /customer/:id`): gửi đủ trường; tuỳ chọn để trống = `null` (BE xoá giá trị), mã rỗng = giữ mã
 * cũ. `branchId` = chi nhánh đang xem, để kết quả trả về mang đúng nhóm/ghi chú của chi nhánh đó.
 */
export function toBeCustomerUpdate(input: CreateCustomerInput, viewBranchId?: string) {
  return {
    ...(codeOf(input.code) && { code: codeOf(input.code) }),
    name: input.name.trim(),
    phone: phoneOf(input.phone),
    email: orNull(input.email),
    birthday: input.birthday,
    gender: input.gender,
    address: orNull(input.address),
    ward: orNull(input.ward),
    province: orNull(input.province),
    type: input.type,
    companyName: orNull(input.companyName),
    taxCode: orNull(input.taxCode),
    idNumber: orNull(input.idNumber),
    ...(viewBranchId && { branchId: viewBranchId }),
  }
}

/** `PUT /customer/:id/branch-profile`: nhóm + ghi chú của CHI NHÁNH (cả hai bắt buộc có mặt, null = xoá). */
export const toBeBranchProfile = (input: Pick<CreateCustomerInput, 'groupId' | 'note'>, branchId?: string) => ({
  groupId: input.groupId,
  note: orNull(input.note),
  ...(branchId && { branchId }),
})
