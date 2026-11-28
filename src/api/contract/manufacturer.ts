import { z } from 'zod'
import { branchStatusSchema } from './branch'
import { idSchema } from './common'

/**
 * Trạng thái dùng chung enum ACTIVE / INACTIVE với chi nhánh (nhãn: `BRANCH_STATUS_LABELS`).
 *
 * Nhà sản xuất theo BE (`GET /manufacturer`). BE trả thêm `isDeleted`, `createdBy`… — zod bỏ qua.
 * Các cột nullable: mock cũ có thể thiếu nên ép `undefined` → `null`.
 */
export const manufacturerSchema = z.object({
  id: idSchema,
  code: z.string().nullish().transform((v) => v ?? null),
  name: z.string().min(1),
  country: z.string().nullish().transform((v) => v ?? null),
  address: z.string().nullish().transform((v) => v ?? null),
  note: z.string().nullish().transform((v) => v ?? null),
  status: branchStatusSchema,
  createdAt: z.string(),
})
export type Manufacturer = z.infer<typeof manufacturerSchema>

/** Cùng luật với `CreateManufacturerRequest` của BE: mã trim + viết hoa trước khi kiểm regex. */
const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(30, 'Mã tối đa 30 ký tự')
  .regex(/^[A-Z0-9_-]+$/, 'Mã chỉ gồm chữ không dấu, chữ số, gạch ngang và gạch dưới')

const nameSchema = z.string().trim().min(1, 'Thiếu tên nhà sản xuất').max(200, 'Tên tối đa 200 ký tự')
const countrySchema = z.string().trim().max(100, 'Quốc gia tối đa 100 ký tự')

export const createManufacturerSchema = z.object({
  code: codeSchema.optional(),
  name: nameSchema,
  country: countrySchema.optional(),
  address: z.string().trim().optional(),
  note: z.string().trim().optional(),
  status: branchStatusSchema.optional(),
})
export type CreateManufacturerInput = z.infer<typeof createManufacturerSchema>

/** PATCH: trường bỏ trống = giữ nguyên; `null` hợp lệ với mã / quốc gia / địa chỉ / ghi chú (xoá giá trị). */
export const updateManufacturerSchema = z.object({
  code: codeSchema.nullable().optional(),
  name: nameSchema.optional(),
  country: countrySchema.nullable().optional(),
  address: z.string().trim().nullable().optional(),
  note: z.string().trim().nullable().optional(),
  status: branchStatusSchema.optional(),
})
export type UpdateManufacturerInput = z.infer<typeof updateManufacturerSchema>

export type ManufacturerListQuery = {
  page: number
  limit: number
  search?: string
  status?: Manufacturer['status']
}

/** `POST /manufacturer/resolve`: tìm hãng theo tên chuẩn hoá hoặc tạo mới; `created` báo hãng vừa được tạo. */
export const resolveManufacturerResultSchema = z.object({
  created: z.boolean(),
  manufacturer: manufacturerSchema,
})
export type ResolveManufacturerResult = z.infer<typeof resolveManufacturerResultSchema>
export type ResolveManufacturerInput = { name: string; country?: string }

/** `GET /manufacturer/countries`: danh sách quốc gia gợi ý (Việt Nam đứng đầu). */
export const manufacturerCountriesSchema = z.array(z.string())
