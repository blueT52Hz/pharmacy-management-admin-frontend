import { z } from 'zod'
import { idSchema } from './common'

export const branchStatusSchema = z.enum(['ACTIVE', 'INACTIVE'])
export type BranchStatus = z.infer<typeof branchStatusSchema>

export const BRANCH_STATUS_LABELS: Record<BranchStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
}

/**
 * Chi nhánh theo BE (`GET /branch`). BE trả thêm `isDeleted`, `createdBy`, `updatedAt`… — zod bỏ qua.
 * `email` / `openingHours` là cột nullable; mock cũ có thể thiếu nên ép `undefined` → `null`.
 */
export const branchSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  name: z.string().min(1),
  phone: z.string(),
  email: z.string().nullish().transform((v) => v ?? null),
  address: z.string(),
  openingHours: z.string().nullish().transform((v) => v ?? null),
  status: branchStatusSchema,
  createdAt: z.string(),
  /** BE chỉ trả cờ này ở danh sách; vắng (undefined) = chưa biết, không hiện nhãn "chưa kết nối". */
  dqgConnected: z.boolean().optional(),
})
export type Branch = z.infer<typeof branchSchema>

/** Cùng luật với `CreateBranchRequest` của BE: mã được trim + viết hoa trước khi kiểm regex. */
const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Thiếu mã chi nhánh')
  .max(20, 'Mã tối đa 20 ký tự')
  .regex(/^[A-Z0-9_-]+$/, 'Mã chỉ gồm chữ không dấu, chữ số, gạch ngang và gạch dưới')

const nameSchema = z.string().trim().min(1, 'Thiếu tên chi nhánh').max(200, 'Tên tối đa 200 ký tự')
const phoneSchema = z.string().trim().min(1, 'Thiếu số điện thoại').max(20, 'Số điện thoại tối đa 20 ký tự')
const addressSchema = z.string().trim().min(1, 'Thiếu địa chỉ')
const emailSchema = z.email('Email không đúng định dạng').max(150, 'Email tối đa 150 ký tự')
const openingHoursSchema = z.string().trim().max(100, 'Giờ mở cửa tối đa 100 ký tự')

export const createBranchSchema = z.object({
  code: codeSchema,
  name: nameSchema,
  phone: phoneSchema,
  address: addressSchema,
  email: emailSchema.optional(),
  openingHours: openingHoursSchema.optional(),
  status: branchStatusSchema.optional(),
})
export type CreateBranchInput = z.infer<typeof createBranchSchema>

/** PATCH: trường bỏ trống = giữ nguyên; `null` chỉ hợp lệ với `email` / `openingHours` (xoá giá trị). */
export const updateBranchSchema = z.object({
  code: codeSchema.optional(),
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
  address: addressSchema.optional(),
  email: emailSchema.nullable().optional(),
  openingHours: openingHoursSchema.nullable().optional(),
  status: branchStatusSchema.optional(),
})
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>

export type BranchListQuery = {
  page: number
  limit: number
  search?: string
  status?: BranchStatus
}
