import { z } from 'zod'
import { branchStatusSchema } from './branch'
import { idSchema } from './common'

/**
 * Nhóm hàng theo BE (`GET /category`). BE trả thêm `isDeleted`, `createdBy`… — zod bỏ qua.
 * `productCount`: số hàng đang KD cộng dồn nhóm con (mock lẫn BE `GET /category` đều trả).
 */
export const drugCategorySchema = z.object({
  id: idSchema,
  code: z.string().nullish().transform((v) => v ?? null),
  name: z.string().min(1, 'Thiếu tên nhóm thuốc'),
  parentId: idSchema.nullish().transform((v) => v ?? null),
  sortOrder: z.number().int().default(0),
  status: branchStatusSchema.default('ACTIVE'),
  productCount: z.number().int().nonnegative().optional(),
})
export type DrugCategory = z.infer<typeof drugCategorySchema>

/**
 * Mã hai nhóm mặc định do hệ thống sinh (seed BE `catalog.seed.ts`) — form sản phẩm tự chọn theo cờ kê đơn của thuốc
 * trong danh mục CSDL Dược.
 */
export const PRESCRIPTION_CATEGORY_CODE = 'THUOC_KE_DON'
export const NON_PRESCRIPTION_CATEGORY_CODE = 'THUOC_KHONG_KE_DON'

/** Giữ tên cũ cho các nơi đang dùng; `productCount` giờ là tuỳ chọn. */
export const drugCategoryWithCountSchema = drugCategorySchema
export type DrugCategoryWithCount = DrugCategory

const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(50, 'Mã tối đa 50 ký tự')
  .regex(/^[A-Z0-9_-]*$/, 'Mã chỉ gồm chữ không dấu, chữ số, gạch ngang và gạch dưới')

/** Form tạo/sửa: chuỗi rỗng = không có mã; caller đổi thành bỏ trường (tạo) hoặc `null` (sửa). */
export const createDrugCategorySchema = z.object({
  code: codeSchema,
  name: z.string().trim().min(1, 'Thiếu tên nhóm thuốc').max(200, 'Tên tối đa 200 ký tự'),
  parentId: idSchema.nullable(),
  sortOrder: z.number().int('Thứ tự phải là số nguyên').min(0, 'Thứ tự không được âm').max(1_000_000, 'Thứ tự tối đa 1.000.000'),
  status: branchStatusSchema,
})
export type CreateDrugCategoryInput = z.infer<typeof createDrugCategorySchema>

/** Body gửi BE. PATCH: chỉ trường đã đổi; `code`/`parentId` = null để xoá. */
export type DrugCategoryPayload = {
  code?: string | null
  name?: string
  parentId?: string | null
  sortOrder?: number
  status?: 'ACTIVE' | 'INACTIVE'
}
