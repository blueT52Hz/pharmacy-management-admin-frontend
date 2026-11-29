import { parseDuplicateDetails, type DrugBrief, type ManualDrugBrief } from '@/api/contract'
import { getApiError } from '@/lib/get-api-error'

/** Lỗi trùng số đăng ký của BE đã đọc `details`: 1616 kèm các thuốc DQG, 1617 kèm thuốc nhập tay + số sản phẩm gắn. */
export type RegistrationDuplicateError =
  | { code: 'DRUG_REGISTRATION_DUPLICATE_DQG'; message: string; drugs: DrugBrief[] }
  | { code: 'DRUG_REGISTRATION_DUPLICATE_MANUAL'; message: string; drug: ManualDrugBrief }

/** 1617: trùng thuốc tự thêm - lỗi duy nhất cho phép ghi đè (modal `RegistrationDuplicateDialog`). */
export type ManualRegistrationDuplicateError = Extract<
  RegistrationDuplicateError,
  { code: 'DRUG_REGISTRATION_DUPLICATE_MANUAL' }
>

/** Lỗi bất kỳ (axios) -> lỗi trùng số đăng ký; null nếu không phải hoặc `details` sai hình (caller xử lý như lỗi thường). */
export function toRegistrationDuplicateError(error: unknown): RegistrationDuplicateError | null {
  const apiError = getApiError(error)
  if (!apiError) return null
  const details = parseDuplicateDetails(apiError.details)
  if (apiError.code === 'DRUG_REGISTRATION_DUPLICATE_DQG' && details?.drugs?.length) {
    return { code: apiError.code, message: apiError.message, drugs: details.drugs }
  }
  if (apiError.code === 'DRUG_REGISTRATION_DUPLICATE_MANUAL' && details?.drug) {
    return { code: apiError.code, message: apiError.message, drug: details.drug }
  }
  return null
}
