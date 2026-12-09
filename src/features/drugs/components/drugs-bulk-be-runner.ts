import { toast } from 'sonner'
import type { QueryClient } from '@tanstack/react-query'
import { ROWS_KEY } from '@/api/hooks/use-price-books'
import { beProductApi } from '@/api/hooks/use-products-be'
import { getApiError } from '@/lib/get-api-error'

export type BeBulkKind = 'activate' | 'deactivate' | 'delete' | 'change_category'

/**
 * Thao tác hàng loạt ở chế độ BE: BE không có API bulk nên chạy TUẦN TỰ từng id (tránh dồn request
 * và để lỗi từng hàng không chặn các hàng sau). Xong thì đồng bộ store mock cho các id thành công
 * (cầu nối) rồi làm mới các query mock liên quan.
 * Trả danh sách lỗi dạng "MÃ: message" để caller toast.
 */
export async function runBeBulk(
  kind: BeBulkKind,
  items: { id: string; code: string }[],
  qc: QueryClient,
  /** Bắt buộc khi `change_category`. */
  categoryId?: string
): Promise<{ succeeded: number; errors: string[] }> {
  const okIds: string[] = []
  const errors: string[] = []
  for (const { id, code } of items) {
    try {
      if (kind === 'delete') await beProductApi.remove(id)
      else if (kind === 'change_category') await beProductApi.setCategory(id, categoryId ?? '')
      else await beProductApi.setStatus(id, kind === 'activate' ? 'ACTIVE' : 'INACTIVE')
      okIds.push(id)
    } catch (error) {
      errors.push(`${code}: ${getApiError(error)?.message ?? 'Đã có lỗi xảy ra!'}`)
    }
  }
  // Import lười: cầu nối nằm trong mocks/ — không kéo MSW vào bundle khi không dùng.
  try {
    const bridge = await import('@/mocks/bridge/catalog-bridge')
    for (const id of okIds) {
      if (kind === 'delete') bridge.removeBridgedProduct(id)
      else await bridge.upsertBridgedProduct(id)
    }
  } catch (error) {
    console.warn('[products] không đồng bộ được store mock sau thao tác hàng loạt', error)
  }
  await Promise.all(
    ['drugs', 'stock', 'drug-detail', 'drug-categories', ...ROWS_KEY].map((k) => qc.invalidateQueries({ queryKey: [k] }))
  )
  return { succeeded: okIds.length, errors }
}

/** Toast "Thành công X, lỗi Y" kèm tối đa 3 thông báo lỗi đầu tiên. */
export function reportBeBulk({ succeeded, errors }: { succeeded: number; errors: string[] }) {
  const head = `Thành công ${succeeded}, lỗi ${errors.length}`
  if (errors.length === 0) {
    toast.success(head)
    return
  }
  const more = errors.length > 3 ? ` (và ${errors.length - 3} lỗi khác)` : ''
  toast.error(`${head}: ${errors.slice(0, 3).join('; ')}${more}`)
}
