import { z } from 'zod'
import { idSchema } from './common'

/**
 * Bảng giá riêng (KiotViet "Thiết lập giá"). Bảng giá chung KHÔNG nằm ở đây —
 * nó là conversions[].sellPrice của từng hàng.
 */
export const outOfBookPolicySchema = z.enum(['allow', 'warn', 'block'])
export type OutOfBookPolicy = z.infer<typeof outOfBookPolicySchema>
export const OUT_OF_BOOK_POLICY_LABELS: Record<OutOfBookPolicy, string> = {
  allow: 'Được phép thêm hàng không có trong bảng giá',
  warn: 'Được phép thêm, gửi cảnh báo',
  block: 'Chỉ được thêm hàng có trong bảng giá',
}

/** Giá gốc của công thức: 3 khoá cố định, hoặc id một bảng giá khác. */
export const PRICE_BASE_LABELS = {
  avgCost: 'Giá vốn',
  lastPurchaseCost: 'Giá nhập cuối',
  general: 'Bảng giá chung',
} as const

/**
 * Công thức tính theo giá vốn / giá nhập cuối: giá gốc tuỳ chi nhánh → BE (D1) bắt buộc gửi `branchId` khi áp công
 * thức (thiếu → 1002 "… phải chọn chi nhánh").
 */
export const formulaNeedsBranch = (formula?: { base: string } | null) =>
  formula?.base === 'avgCost' || formula?.base === 'lastPurchaseCost'

export const priceBookFormulaSchema = z.object({
  base: z.string().min(1, 'Chưa chọn giá gốc'),
  op: z.enum(['+', '-']),
  amount: z.number().nonnegative('Giá trị công thức không được âm').max(1_000_000_000, 'Giá trị công thức tối đa 1.000.000.000'),
  unit: z.enum(['vnd', '%']),
})
export type PriceBookFormula = z.infer<typeof priceBookFormulaSchema>

const priceBookFields = z.object({
  name: z.string().trim().min(1, 'Thiếu tên bảng giá'),
  startAt: z.string().min(1, 'Thiếu ngày bắt đầu'),
  endAt: z.string().min(1, 'Thiếu ngày kết thúc'),
  status: z.enum(['active', 'inactive']),
  /** Rỗng = toàn hệ thống. */
  branchIds: z.array(idSchema),
  /** Rỗng = mọi người bán. */
  userIds: z.array(idSchema),
  outOfBookPolicy: outOfBookPolicySchema,
  formula: priceBookFormulaSchema.optional(),
})

export const priceBookSchema = priceBookFields.extend({
  id: idSchema,
  createdAt: z.string(),
  itemCount: z.number().int().nonnegative(),
  /** BE: người gọi có được sửa bảng này không (D2). Mock không trả → coi là sửa được. */
  editable: z.boolean().optional(),
})
export type PriceBook = z.infer<typeof priceBookSchema>

export const priceBookInputSchema = priceBookFields
  .extend({ reapplyFormula: z.boolean().optional() })
  .refine((v) => new Date(v.endAt).getTime() > new Date(v.startAt).getTime(), {
    message: 'Ngày kết thúc phải sau ngày bắt đầu',
    path: ['endAt'],
  })
export type PriceBookInput = z.infer<typeof priceBookInputSchema>

export const priceBookItemSchema = z.object({
  priceBookId: idSchema,
  drugId: idSchema,
  unitId: idSchema,
  price: z.number().int().nonnegative(),
})
export type PriceBookItem = z.infer<typeof priceBookItemSchema>

// BE 20/11 (K7): giá tối đa 1.000.000.000 (vượt → 400).
const priceValueSchema = z.number().int('Giá phải là số nguyên').nonnegative('Giá không được âm')
  .max(1_000_000_000, 'Giá tối đa 1.000.000.000')
export const setGeneralPriceSchema = z.object({ drugId: idSchema, unitId: idSchema, price: priceValueSchema })
/** price = null → bỏ hàng khỏi bảng. */
export const setBookItemSchema = z.object({ drugId: idSchema, unitId: idSchema, price: priceValueSchema.nullable() })

/** Một dòng trang Thiết lập giá = một (hàng, đơn vị). Giá vốn đã nhân hệ số đơn vị. */
export const priceRowSchema = z.object({
  drugId: idSchema,
  unitId: idSchema,
  code: z.string(),
  name: z.string(),
  unitName: z.string(),
  factor: z.number().int().positive(),
  /**
   * `null` = chưa biết (BE 19/11, D1: không chọn chi nhánh, hàng hết lô, chưa có phiếu nhập) hoặc người xem không có
   * quyền xem giá vốn (D5). Không coi là 0.
   */
  avgCost: z.number().nonnegative().nullable(),
  lastPurchaseCost: z.number().nonnegative().nullable(),
  generalPrice: z.number().nonnegative(),
  /** bookId → giá; null = hàng chưa có trong bảng đó. */
  prices: z.record(z.string(), z.number().nullable()),
})
export type PriceRow = z.infer<typeof priceRowSchema>

export const applicablePriceBookSchema = priceBookSchema.extend({ items: z.array(priceBookItemSchema) })
export type ApplicablePriceBook = z.infer<typeof applicablePriceBookSchema>

export const priceCompareOpSchema = z.enum(['lt', 'lte', 'eq', 'gt', 'gte'])
export type PriceCompareOp = z.infer<typeof priceCompareOpSchema>
export const PRICE_COMPARE_OP_LABELS: Record<PriceCompareOp, string> = {
  lt: 'Nhỏ hơn', lte: 'Nhỏ hơn hoặc bằng', eq: 'Bằng', gt: 'Lớn hơn', gte: 'Lớn hơn hoặc bằng',
}
export const priceCompareBaseSchema = z.enum(['avgCost', 'lastPurchaseCost'])
export type PriceCompareBase = z.infer<typeof priceCompareBaseSchema>

/** Lọc tồn của trang giá — tập con của stockFilterSchema (không có 'custom'). */
export const priceStockFilterSchema = z.enum(['all', 'in_stock', 'out_of_stock', 'below_min', 'above_max'])
export type PriceStockFilter = z.infer<typeof priceStockFilterSchema>
