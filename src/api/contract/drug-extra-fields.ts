import { z } from 'zod'
import { idSchema } from './common'
import { weightUnitSchema } from './drug-enums'

export const MAX_DRUG_IMAGES = 5
export const MAX_DRUG_IMAGE_BYTES = 2 * 1024 * 1024
/** Data URL base64 dài ~4/3 kích thước tệp + phần đầu "data:image/...;base64,". */
export const MAX_DRUG_IMAGE_DATA_URL_LENGTH = Math.ceil(MAX_DRUG_IMAGE_BYTES / 3) * 4 + 64

const IMAGE_DATA_URL = /^data:image\/[a-z0-9.+-]+;base64,/i
/** Ảnh đã lưu ở BE (`/api/uploads/…` qua proxy) hoặc URL ngoài. */
const IMAGE_STORED_URL = /^(https?:\/\/|\/)\S+$/

/** Ảnh mới chọn là data URL (mock lưu luôn trong RAM; chế độ BE tải lên lúc lưu); ảnh đã lưu ở BE là đường dẫn. */
export const drugImageSchema = z
  .string()
  .refine((s) => IMAGE_DATA_URL.test(s) || IMAGE_STORED_URL.test(s), 'Ảnh phải là tệp hình ảnh')
  .refine((s) => s.length <= MAX_DRUG_IMAGE_DATA_URL_LENGTH, 'Ảnh vượt quá 2MB')

/** Trường Spec A2 thêm vào hàng hóa — trộn vào drugFields của drug.ts. */
export const drugExtraFields = {
  /** Mã vạch cấp hàng ('' = chưa có). Khác rỗng thì không được trùng giữa các hàng. */
  barcode: z.string().max(50, 'Mã vạch tối đa 50 ký tự'),
  shortName: z.string().max(100, 'Tên viết tắt tối đa 100 ký tự'),
  images: z.array(drugImageSchema).max(MAX_DRUG_IMAGES, `Tối đa ${MAX_DRUG_IMAGES} ảnh`),
  weight: z.number().nonnegative('Trọng lượng không được âm').max(999_999_999, 'Trọng lượng tối đa 999.999.999').optional(),
  weightUnit: weightUnitSchema,
  locationIds: z.array(idSchema),
  description: z.string().max(5000, 'Mô tả tối đa 5000 ký tự'),
  orderNote: z.string().max(2000, 'Ghi chú đặt hàng tối đa 2000 ký tự'),
}
