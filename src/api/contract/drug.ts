import { z } from 'zod'
import { idSchema } from './common'

/** Dạng bào chế — danh sách đóng để tránh nhập tự do rồi lệch nhau. */
export const dosageFormSchema = z.enum([
  'vien-nen', 'vien-nang', 'vien-sui', 'siro', 'thuoc-tiem',
  'kem-boi', 'thuoc-nho-mat', 'bot-pha', 'thuoc-dat', 'xit',
])
export type DosageForm = z.infer<typeof dosageFormSchema>

export const DOSAGE_FORM_LABELS: Record<DosageForm, string> = {
  'vien-nen': 'Viên nén',
  'vien-nang': 'Viên nang',
  'vien-sui': 'Viên sủi',
  siro: 'Siro',
  'thuoc-tiem': 'Thuốc tiêm',
  'kem-boi': 'Kem bôi',
  'thuoc-nho-mat': 'Thuốc nhỏ mắt',
  'bot-pha': 'Bột pha',
  'thuoc-dat': 'Thuốc đặt',
  xit: 'Thuốc xịt',
}

export const drugStatusSchema = z.enum(['active', 'inactive'])
export type DrugStatus = z.infer<typeof drugStatusSchema>

/**
 * Một mức đơn vị của thuốc. factor = số đơn vị GỐC mà mức này chứa.
 * Ví dụ thuốc có đơn vị gốc là Viên: Viên factor=1, Vỉ factor=10, Hộp factor=100.
 */
export const drugUnitConversionSchema = z.object({
  id: idSchema,
  drugId: idSchema,
  unitId: idSchema,
  factor: z.number().int('Hệ số quy đổi phải là số nguyên')
    .positive('Hệ số quy đổi phải lớn hơn 0'),
  allowLooseSale: z.boolean(),
  barcode: z.string().optional(),
  sellPrice: z.number().nonnegative('Giá bán không được âm'),
  /**
   * Mã đơn vị tính quốc gia (liên thông CSDL Dược Quốc gia). Tuỳ chọn: chưa
   * ghép mã thì để trống, KHÔNG điền giả. Chỉ ghi qua PUT /integrations/dqg/mappings.
   */
  nationalUnitId: z.string().optional(),
})
export type DrugUnitConversion = z.infer<typeof drugUnitConversionSchema>

/** Một dòng quy đổi lúc nhập liệu — chưa có id và chưa gắn drugId. */
export const drugConversionInputSchema = drugUnitConversionSchema.omit({
  id: true,
  drugId: true,
  // Mã quốc gia chỉ đi qua màn hình ghép mã, không đi qua form thuốc.
  nationalUnitId: true,
})
export type DrugConversionInput = z.infer<typeof drugConversionInputSchema>

export const drugSchema = z.object({
  id: idSchema,
  code: z.string().min(1, 'Thiếu mã thuốc'),
  name: z.string().min(1, 'Thiếu tên thuốc'),
  genericName: z.string().min(1, 'Thiếu tên hoạt chất'),
  strength: z.string().min(1, 'Thiếu hàm lượng'),
  dosageForm: dosageFormSchema,
  manufacturer: z.string().min(1, 'Thiếu tên nhà sản xuất'),
  countryOfOrigin: z.string().min(1, 'Thiếu nước sản xuất'),
  registrationNumber: z.string().min(1, 'Thiếu số đăng ký'),
  categoryId: idSchema,
  baseUnitId: idSchema,
  isPrescriptionOnly: z.boolean(),
  isControlled: z.boolean(),
  status: drugStatusSchema,
  /**
   * Mã thuốc quốc gia. Tuỳ chọn: thuốc mới tạo chưa ghép mã, và trạng thái
   * "chưa ghép" phải biểu diễn được. Chỉ ghi qua PUT /integrations/dqg/mappings.
   */
  nationalDrugId: z.string().optional(),
})
export type Drug =z.infer<typeof drugSchema>

export const drugWithUnitsSchema = drugSchema.extend({
  conversions: z.array(drugUnitConversionSchema),
})
export type DrugWithUnits = z.infer<typeof drugWithUnitsSchema>

/** Payload tạo thuốc: chưa có id, conversions chưa có id và drugId. */
export const createDrugSchema = drugSchema
  .omit({ id: true, status: true, nationalDrugId: true })
  .extend({
  conversions: z
    .array(drugConversionInputSchema)
    .min(1, 'Phải có ít nhất một đơn vị'),
})
export type CreateDrugInput = z.infer<typeof createDrugSchema>

export const updateDrugSchema = createDrugSchema.extend({
  status: drugStatusSchema,
})
export type UpdateDrugInput = z.infer<typeof updateDrugSchema>

export const drugListQuerySchema = z.object({
  q: z.string().optional(),
  categoryIds: z.array(idSchema).optional(),
  dosageForms: z.array(dosageFormSchema).optional(),
  statuses: z.array(drugStatusSchema).optional(),
  // KHÔNG dùng z.coerce.boolean(): Boolean('false') === true, nên 'false'
  // từ query string sẽ thành true. Client truyền boolean thật, handler so chuỗi.
  isPrescriptionOnly: z.boolean().optional(),
})
export type DrugListQuery = z.infer<typeof drugListQuerySchema>
