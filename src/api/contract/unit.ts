import { z } from 'zod'
import { idSchema } from './common'

/** Đơn vị tính theo BE (`GET /unit`). BE trả thêm `isDeleted`, `createdBy`… — zod bỏ qua. */
export const unitSchema = z.object({
  id: idSchema,
  code: z.string(),
  name: z.string().min(1, 'Thiếu tên đơn vị'),
  note: z.string().nullish().transform((v) => v ?? null),
  createdAt: z.string().optional(),
  /** Mã đơn vị CSDL Dược (BE `GET /unit` trả thêm; mock không có). */
  nationalUnitCode: z.string().nullish(),
})
export type Unit = z.infer<typeof unitSchema>

/** Cùng luật `CreateUnitRequest` của BE: mã trim + viết hoa rồi mới kiểm regex. */
const unitCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Thiếu mã đơn vị')
  .max(20, 'Mã tối đa 20 ký tự')
  .regex(/^[A-Z0-9_-]+$/, 'Mã chỉ gồm chữ không dấu, chữ số, gạch ngang và gạch dưới')

const unitNameSchema = z.string().trim().min(1, 'Thiếu tên đơn vị').max(50, 'Tên tối đa 50 ký tự')

export const createUnitSchema = z.object({
  code: unitCodeSchema,
  name: unitNameSchema,
  note: z.string().trim().optional(),
})
export type CreateUnitInput = z.infer<typeof createUnitSchema>

/** PATCH: bỏ trống = giữ nguyên; `note: null` = xoá ghi chú. */
export const updateUnitSchema = z.object({
  code: unitCodeSchema.optional(),
  name: unitNameSchema.optional(),
  note: z.string().trim().nullable().optional(),
})
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>

export type UnitListQuery = { page: number; limit: number; search?: string }
