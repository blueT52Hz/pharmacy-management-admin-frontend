import type { FieldErrors, UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import type { ApiError, UpdateDrugInput } from '@/api/contract'
import { getApiError } from '@/lib/get-api-error'

/** Mã lỗi server → ô trên form. Mã không có trong bảng thì caller toast. */
const FIELD_BY_CODE: Partial<Record<string, keyof UpdateDrugInput>> = {
  DUPLICATE_CODE: 'code',
  DUPLICATE_REGISTRATION: 'registrationNumber',
  DQG_ALREADY_LINKED: 'nationalDrugId',
  TRACK_LOTS_LOCKED: 'trackLots',
  BASE_UNIT_LOCKED: 'baseUnitId',
  TYPE_LOCKED: 'type',
  DUPLICATE_BARCODE: 'barcode',
  TOO_MANY_IMAGES: 'images',
  IMAGE_TOO_LARGE: 'images',
}

export type DrugFormTab = 'info' | 'description'
const DESCRIPTION_FIELDS: string[] = ['description', 'orderNote', 'indications', 'dosageNote', 'storageNote']

/** Lỗi chỉ nằm ở tab Mô tả → mở tab đó; có lỗi ở chỗ khác → mở tab Thông tin. */
export const tabOfErrors = (errors: FieldErrors<UpdateDrugInput>): DrugFormTab =>
  Object.keys(errors).every((k) => DESCRIPTION_FIELDS.includes(k)) ? 'description' : 'info'

/** Lỗi zod của từng dòng quy đổi (hệ số, giá, chưa chọn đơn vị) gom lại hiện dưới editor. */
export function collectConversionErrors(
  convErrors: FieldErrors<UpdateDrugInput>['conversions']
): string[] {
  const out = new Set<string>()
  if (convErrors?.message) out.add(convErrors.message)
  if (Array.isArray(convErrors)) {
    for (const e of convErrors) {
      if (e?.unitId) out.add('Có dòng chưa chọn đơn vị')
      if (e?.factor?.message) out.add(e.factor.message)
      if (e?.sellPrice?.message) out.add(e.sellPrice.message)
    }
  }
  return [...out]
}

/**
 * Lỗi khi tạo inline mục danh mục (Đường dùng/Vị trí): trùng tên → hiện dưới ô
 * picker tương ứng; lỗi khác (FORBIDDEN, mạng...) → toast.
 */
export function reportCatalogCreateError(
  form: UseFormReturn<UpdateDrugInput>,
  field: 'routeId' | 'locationIds',
  error: unknown,
  fallback: string
) {
  const apiError = getApiError(error)
  // Mock báo trùng tên là DUPLICATE_NAME; BE `/location`, `/route` dùng mã chung DUPLICATE_CODE (1601).
  const duplicate = apiError?.code === 'DUPLICATE_NAME' || apiError?.code === 'DUPLICATE_CODE'
  if (duplicate && apiError) {
    form.setError(field, { type: 'server', message: apiError.message })
    return
  }
  toast.error(apiError?.message ?? fallback)
}

/** Gắn lỗi server vào đúng ô. Trả true nếu đã xử lý (caller không toast). */
export function mapDrugApiError(
  form: UseFormReturn<UpdateDrugInput>,
  apiError: ApiError | null | undefined,
  setConvErrors: (errs: string[]) => void
): boolean {
  if (!apiError) return false
  if (apiError.code === 'INVALID_CONVERSIONS') {
    const details = Array.isArray(apiError.details)
      ? apiError.details.filter((d): d is string => typeof d === 'string')
      : []
    setConvErrors(details.length > 0 ? details : [apiError.message])
    return true
  }
  const field = FIELD_BY_CODE[apiError.code]
  if (!field) return false
  form.setError(field, { type: 'server', message: apiError.message })
  return true
}

/** Luật R08 của BE: đơn vị cơ bản thiếu mã CSDL Dược (1641) hoặc mã không thuộc quy cách đóng gói (1642). */
const NATIONAL_UNIT_ERROR_CODES = new Set(['DQG_BASE_UNIT_CODE_REQUIRED', 'DQG_BASE_UNIT_CODE_NOT_IN_PACKAGING'])

/**
 * Lỗi của BE `/product`: trùng mã (1601 DUPLICATE_CODE) → ô mã hàng, hoặc ô mã vạch nếu message nhắc barcode.
 * Tạo mới (mã tự sinh): trùng mã → toast "Không sinh được mã hàng". Mã khác (INVALID_REFERENCE…) trả false để caller toast nguyên message BE.
 */
export function mapBeProductError(
  form: UseFormReturn<UpdateDrugInput>,
  apiError: ApiError | null | undefined,
  creating = false
): boolean {
  // Liên thông CSDL Dược (R08): đơn vị cơ bản của hàng gắn thuốc quốc gia thiếu mã CSDL Dược, hoặc mã không thuộc
  // quy cách đóng gói của thuốc. Nhận diện theo mã lỗi BE (1641/1642) và gắn vào ô đơn vị cơ bản; người dùng sửa
  // ở màn Đơn vị tính (cột "Mã CSDL Dược").
  if (apiError && NATIONAL_UNIT_ERROR_CODES.has(apiError.code)) {
    form.setError('baseUnitId', { type: 'server', message: apiError.message })
    toast.error(apiError.message)
    return true
  }
  if (apiError?.code !== 'DUPLICATE_CODE') return false
  // Trùng mã vạch: BE báo "Mã vạch X đã được dùng ở sản phẩm/đơn vị bán khác" — có thể là mã vạch của hàng
  // hoặc của một dòng đơn vị, không biết ô nào → để caller toast nguyên câu BE (có kèm mã vạch bị trùng).
  if (/barcode|mã vạch/i.test(apiError.message)) return false
  // Trùng quy cách: "Thuốc này đã có sản phẩm X cùng quy cách đơn vị" — cùng mã 1601 nhưng không phải lỗi ô mã hàng;
  // toast nguyên câu BE (có mã sản phẩm đã có) để người dùng đổi bộ đơn vị.
  if (/quy cách/i.test(apiError.message)) return false
  // Tạo mới: mã do hệ thống sinh (ô chỉ đọc, FE không gửi code) → trùng nghĩa là sinh mã hết lượt thử, không phải lỗi của ô.
  if (creating) {
    toast.error('Không sinh được mã hàng, vui lòng bấm Lưu lại')
    return true
  }
  form.setError('code', { type: 'server', message: 'Mã hàng đã được dùng (kể cả hàng đã xoá)' })
  return true
}
