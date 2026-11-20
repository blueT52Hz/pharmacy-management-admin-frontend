import { getApiError, isForbiddenError } from '@/lib/get-api-error'

/** BE 19/11 (B7): vai trò chi nhánh chỉ huỷ được hoá đơn thu trong vòng 7×24 giờ; quản trị chuỗi không giới hạn. */
export const VOID_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

export const VOID_TOO_OLD_HINT =
  'Hoá đơn đã thu quá 7 ngày — chỉ quản trị chuỗi huỷ được'

export type VoidAccess = 'hidden' | 'allowed' | 'too-old'

/**
 * Nút "Huỷ hoá đơn" (đơn đã thu) theo quyền `order:void` (M3) và hạn 7 ngày (B7).
 * `soldAt` = thời điểm thu tiền (`completedAt` BE). Ngày hỏng → để BE quyết (allowed).
 */
export function voidAccess(input: {
  canVoid: boolean
  allBranches: boolean
  soldAt: string
  now?: number
}): VoidAccess {
  if (!input.canVoid) return 'hidden'
  if (input.allBranches) return 'allowed'
  const at = Date.parse(input.soldAt)
  if (Number.isNaN(at)) return 'allowed'
  return (input.now ?? Date.now()) - at > VOID_WINDOW_MS ? 'too-old' : 'allowed'
}

/**
 * 403 khi huỷ hoá đơn đã thu: quá 7 ngày (BE nêu rõ trong message) hoặc thiếu `order:void` → cần quản lý duyệt.
 */
export function voidErrorMessage(error: unknown): string {
  const apiMsg = getApiError(error)?.message
  if (isForbiddenError(error))
    return apiMsg?.includes('7 ngày') ? apiMsg : 'Cần quản lý duyệt huỷ hoá đơn'
  return (
    apiMsg ?? (error instanceof Error ? error.message : 'Đã có lỗi xảy ra!')
  )
}
