import { z } from 'zod'
import { leafletDrugFieldsSchema, specialControlTypeSchema, type LeafletDrugFields, type ManualDrugInput } from '@/api/contract'
import type { BeCatalogDrugDetail } from '@/api/hooks/use-catalog-drugs-be'

/** Chuỗi tuỳ chọn, tối đa `max` ký tự (độ dài cột bảng `drugs` của BE; vượt thì BE trả 400). */
const optional = (label: string, max?: number) =>
  max ? z.string().trim().max(max, `${label} tối đa ${max} ký tự`) : z.string()
const required = (label: string, max?: number) =>
  (max ? z.string().trim().max(max, `${label} tối đa ${max} ký tự`) : z.string().trim()).min(1, `Thiếu ${label.toLowerCase()}`)

/**
 * Form thuốc tự thêm ở Danh sách thuốc: đúng bộ trường `ManualDrugInput` của BE, mọi ô văn bản mặc định `''`.
 * Bắt buộc: số đăng ký, tên, hoạt chất (BE bắt buộc).
 */
export const catalogDrugFormSchema = z.object({
  registrationNumber: required('Số đăng ký', 50),
  name: required('Tên thuốc', 250),
  ingredients: required('Hoạt chất'),
  strength: optional('Hàm lượng', 100),
  dosageFormText: optional('Dạng bào chế', 250),
  packagingSpec: optional('Quy cách đóng gói', 250),
  manufacturerName: optional('Hãng sản xuất', 250),
  countryOfOrigin: optional('Nước sản xuất', 100),
  route: optional('Đường dùng', 100),
  drugGroup: optional('Nhóm thuốc', 100),
  shelfLife: optional('Hạn dùng', 100),
  specialControlType: specialControlTypeSchema,
  isPrescription: z.boolean(),
  indications: optional('Chỉ định'),
  dosage: optional('Liều dùng'),
  contraindications: optional('Chống chỉ định'),
  sideEffects: optional('Tác dụng không mong muốn'),
  warnings: optional('Thận trọng'),
  interactions: optional('Tương tác thuốc'),
  pregnancyLactation: optional('Phụ nữ có thai và cho con bú'),
  overdose: optional('Quá liều'),
  storage: optional('Bảo quản'),
})
export type CatalogDrugFormValues = z.infer<typeof catalogDrugFormSchema>

/** Các ô văn bản (mọi khoá trừ cờ kê đơn). */
type TextKey = Exclude<keyof CatalogDrugFormValues, 'isPrescription' | 'specialControlType'>
const TEXT_KEYS = Object.keys(catalogDrugFormSchema.shape).filter(
  (k) => k !== 'isPrescription' && k !== 'specialControlType'
) as TextKey[]

/** Ô trống trên form; null/undefined từ BE hoặc OCR thành ''. */
function fill(
  source: Partial<Record<TextKey, string | null | undefined>> & { specialControlType?: number | null },
  isPrescription: boolean
): CatalogDrugFormValues {
  const text = Object.fromEntries(TEXT_KEYS.map((k) => [k, source[k] ?? ''])) as Record<TextKey, string>
  return { ...text, isPrescription, specialControlType: source.specialControlType ?? 0 }
}

export const emptyCatalogDrugForm = (): CatalogDrugFormValues => fill({}, false)

/** Mở form Sửa từ chi tiết thuốc (`GET /drug/:id`). */
export const fromCatalogDrugDetail = (d: BeCatalogDrugDetail): CatalogDrugFormValues => fill(d, d.isPrescription)

/** Các trường tờ HDSD đang có trên form, dùng khi chỉ gắn tờ HDSD vào thuốc (không qua kiểm trường bắt buộc). */
export const toLeafletFieldsBody = (v: CatalogDrugFormValues): LeafletDrugFields =>
  Object.fromEntries(leafletDrugFieldsSchema.keyof().options.map((k) => [k, v[k].trim() || null])) as LeafletDrugFields

/**
 * Form -> body BE. Trường tuỳ chọn để trống gửi `null` (không phải `undefined`): BE bỏ qua `undefined` khi sửa nên
 * gửi thiếu thì giá trị cũ không bị xoá.
 */
export function toManualDrugInput(v: CatalogDrugFormValues): ManualDrugInput {
  const text = Object.fromEntries(TEXT_KEYS.map((k) => [k, v[k].trim() || null])) as Record<TextKey, string | null>
  return {
    ...text,
    registrationNumber: v.registrationNumber.trim(),
    name: v.name.trim(),
    ingredients: v.ingredients.trim(),
    isPrescription: v.isPrescription,
    specialControlType: v.specialControlType,
  }
}
