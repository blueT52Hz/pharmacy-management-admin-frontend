import {
  MAX_DRUG_IMAGES, MAX_DRUG_IMAGE_DATA_URL_LENGTH,
  type CreateDrugInput, type UpdateDrugInput,
} from '@/api/contract'
import { validateConversions } from '@/lib/unit-conversion'
import { store } from '@/mocks/store'

type CheckError = { status: number; code: string; message: string; details?: unknown }

/**
 * Kiểm tra cần đọc store (trùng mã/SĐK, quy đổi, liên kết DQG). Ràng buộc theo
 * loại hàng đã nằm trong refineDrugInput của contract.
 */
export function checkDrugInput(
  input: CreateDrugInput | UpdateDrugInput,
  editingId?: string
): CheckError | null {
  const others = store.drugs.filter((d) => d.id !== editingId)
  if (input.code && others.some((d) => d.code === input.code)) {
    return { status: 409, code: 'DUPLICATE_CODE', message: `Mã hàng ${input.code} đã tồn tại` }
  }
  // Mã vạch rỗng không tính trùng; so sau khi trim.
  const barcode = input.barcode.trim()
  if (barcode && others.some((d) => d.barcode.trim() === barcode)) {
    return { status: 409, code: 'DUPLICATE_BARCODE', message: `Mã vạch ${barcode} đã được dùng cho hàng khác` }
  }
  if (input.routeId && !store.routes.some((r) => r.id === input.routeId)) {
    return { status: 400, code: 'VALIDATION_ERROR', message: 'Đường dùng không tồn tại' }
  }
  if (input.locationIds.some((id) => !store.locations.some((l) => l.id === id))) {
    return { status: 400, code: 'VALIDATION_ERROR', message: 'Vị trí không tồn tại' }
  }
  // Kiểm DQG TRƯỚC SĐK: cùng mã DQG thì SĐK (điền từ DQG) luôn trùng theo,
  // báo "đã gắn với…" ở ô picker mới đúng nguyên nhân.
  if (input.nationalDrugId) {
    if (!store.dqgNationalDrugs.some((n) => n.nationalDrugId === input.nationalDrugId)) {
      return { status: 400, code: 'VALIDATION_ERROR', message: 'Mã thuốc quốc gia không tồn tại' }
    }
    const holder = others.find((d) => d.nationalDrugId === input.nationalDrugId)
    if (holder) {
      return {
        status: 409,
        code: 'DQG_ALREADY_LINKED',
        message: `Mã DQG này đã gắn với "${holder.name}" (${holder.code})`,
      }
    }
  }
  // SĐK rỗng (hàng thường) không tính trùng.
  if (input.registrationNumber && others.some((d) => d.registrationNumber === input.registrationNumber)) {
    return { status: 409, code: 'DUPLICATE_REGISTRATION', message: 'Số đăng ký đã tồn tại' }
  }
  const convErrors = validateConversions(input.baseUnitId, input.conversions)
  if (convErrors.length > 0) {
    return { status: 400, code: 'INVALID_CONVERSIONS', message: convErrors[0], details: convErrors }
  }
  return null
}

/** Kiểm ảnh trên body thô. Trả lỗi TOO_MANY_IMAGES / IMAGE_TOO_LARGE (spec §6). */
export function checkDrugImages(body: unknown): CheckError | null {
  const images = (body as { images?: unknown } | null)?.images
  if (!Array.isArray(images)) return null
  if (images.length > MAX_DRUG_IMAGES) {
    return { status: 400, code: 'TOO_MANY_IMAGES', message: `Tối đa ${MAX_DRUG_IMAGES} ảnh cho một hàng hóa` }
  }
  if (images.some((s) => typeof s === 'string' && s.length > MAX_DRUG_IMAGE_DATA_URL_LENGTH)) {
    return { status: 400, code: 'IMAGE_TOO_LARGE', message: 'Mỗi ảnh tối đa 2MB' }
  }
  return null
}
