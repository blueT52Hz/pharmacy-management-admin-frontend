import { toast } from 'sonner'
import { DQG_ERROR_BRANCH_NOT_CONNECTED } from '@/api/contract'
import { getApiError } from '@/lib/get-api-error'

/**
 * Dòng mô tả cho một phần tử `details` của lỗi liên thông: hoặc là thuốc chưa
 * ghép mã (UNMAPPED_DRUGS) hoặc là chuỗi lý do (INVALID_PAYLOAD).
 */
function describeDetail(d: unknown): string | null {
  if (typeof d === 'string') return d
  if (d && typeof d === 'object' && 'drugName' in d) {
    const item = d as { drugName: string; missing?: string; unitName?: string }
    return item.missing === 'unit'
      ? `${item.drugName} (thiếu mã đơn vị${item.unitName ? ` ${item.unitName}` : ''})`
      : `${item.drugName} (thiếu mã thuốc)`
  }
  return null
}

/**
 * Báo lỗi khi gửi / tra trạng thái / ghép mã. Mutation của hook không tự toast
 * (onError no-op) nên UI gọi hàm này. UNMAPPED_DRUGS và INVALID_PAYLOAD (HTTP 422)
 * kèm danh sách thuốc/lý do để người dùng biết cần sửa gì. BRANCH_NOT_CONNECTED
 * kèm nút "Kết nối" khi caller truyền `onGoToConnections` (lib không có router
 * nên caller tự điều hướng).
 */
export function reportDqgError(
  error: unknown,
  fallback = 'Đã có lỗi xảy ra',
  opts: { onGoToConnections?: () => void } = {}
) {
  const apiError = getApiError(error)
  if (!apiError) {
    toast.error(fallback)
    return
  }
  if (apiError.code === DQG_ERROR_BRANCH_NOT_CONNECTED && opts.onGoToConnections) {
    toast.error(apiError.message, {
      duration: 12_000,
      action: { label: 'Kết nối', onClick: opts.onGoToConnections },
    })
    return
  }
  const lines = Array.isArray(apiError.details)
    ? apiError.details.map(describeDetail).filter((l): l is string => !!l)
    : []
  toast.error(apiError.message, {
    description: lines.length ? lines.join('; ') : undefined,
    duration: lines.length ? 12_000 : undefined,
  })
}
