import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { toast } from 'sonner'
import type { SalesOrderDetail } from '@/api/contract'
import { useOrderGuidance, useSaveOrderGuidance } from '@/api/hooks/use-order-guidance'
import { getApiError } from '@/lib/get-api-error'
import { guidancePublicUrl } from '@/features/guidance/lib/guidance-view-model'
import { initDraftState, type GuidanceDraftState } from './guidance-draft-state'

/**
 * PHA-101: luồng duyệt hướng dẫn dùng thuốc + in QR kèm hoá đơn. Chỉ đơn BE đã thu tiền mới có panel duyệt.
 * Bấm In: lưu bản duyệt (và token) TRƯỚC, lưu lỗi thì không in để không in QR trỏ tới nội dung chưa lưu.
 */
export function useReceiptGuidance(order: SalesOrderDetail | null, open: boolean) {
  const eligible = open && order?.status === 'completed'
  const query = useOrderGuidance(order?.id, Boolean(eligible))
  const save = useSaveOrderGuidance()
  const [draft, setDraft] = useState<GuidanceDraftState | null>(null)
  const [printUrl, setPrintUrl] = useState<string | undefined>()

  // Mỗi lần mở hộp thoại / nhận nháp mới: dựng lại trạng thái duyệt từ bản BE trả về.
  useEffect(() => {
    // Không đụng `printUrl` ở đây: sau khi lưu, BE tải lại bản đã lưu và effect này chạy, nhưng QR của lần in đang diễn ra
    // phải còn nguyên (chỉ xoá khi đóng hộp thoại).
    if (query.data) setDraft(initDraftState(query.data.content, query.data.qrEnabled))
  }, [query.data])
  useEffect(() => {
    if (!open) {
      setDraft(null)
      setPrintUrl(undefined)
    }
  }, [open])

  const print = async () => {
    const data = query.data
    // Không có panel (đơn mock / chưa thu tiền / chưa tải được) hoặc chưa từng duyệt và để tắt QR: in như cũ.
    if (!order || !draft || !data || (!data.reviewed && !draft.qrEnabled)) {
      window.print()
      return
    }
    try {
      const result = await save.mutateAsync({
        orderId: order.id,
        content: draft.content,
        qrEnabled: draft.qrEnabled,
      })
      // Cập nhật URL QR đồng bộ để bản in (portal) đã có QR khi gọi window.print().
      flushSync(() => setPrintUrl(result.publicToken ? guidancePublicUrl(result.publicToken) : undefined))
      window.print()
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Không lưu được hướng dẫn dùng thuốc, chưa in hoá đơn')
    }
  }

  return {
    /** Có hiện panel duyệt không. */
    showPanel: Boolean(eligible) && Boolean(draft),
    loading: Boolean(eligible) && query.isPending,
    /** Không dựng được hướng dẫn (lỗi mạng / BE): báo nhân viên, nút In vẫn in hoá đơn không QR. */
    loadFailed: Boolean(eligible) && query.isError,
    draft,
    setDraft,
    printUrl,
    saving: save.isPending,
    print,
  }
}
