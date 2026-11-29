import { useEffect, useRef, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useDrugLeafletDraft } from '@/api/hooks/use-drug-leaflet-drafts'
import { getApiError } from '@/lib/get-api-error'
import { fromLeafletDrugFields, type CatalogDrugFormValues } from './catalog-drug-form-schema'

/** Báo khi bản nháp đã được người khác lưu / bỏ (1614) - dùng chung với lúc lưu. */
// eslint-disable-next-line react-refresh/only-export-components
export const LEAFLET_DRAFT_CLOSED_MESSAGE = 'Bản nháp đã được người khác lưu hoặc bỏ'

type Options = {
  /** Bản nháp đang mở trong drawer thêm thuốc; null = không điền từ ảnh (hook không làm gì). */
  draftId: string | null
  form: UseFormReturn<CatalogDrugFormValues>
  /** Không mở được bản nháp (lỗi đọc ảnh, đã đóng): đóng drawer. */
  onClose: () => void
}

/**
 * Điền form thuốc từ bản nháp tờ HDSD: READY mới điền (một lần), PROCESSING thì chờ lần hỏi lại, FAILED / READY mà
 * không có kết quả / 1614 thì báo và đóng drawer. Đã điền rồi mà lần hỏi lại lỗi tạm thì giữ form đang sửa.
 */
export function useCatalogDrugLeafletPrefill({ draftId, form, onClose }: Options) {
  const qc = useQueryClient()
  // Đã điền xong hoặc đã dừng: thôi hỏi chi tiết bản nháp.
  const [stopped, setStopped] = useState(false)
  const draftQuery = useDrugLeafletDraft(stopped ? null : draftId)
  // Ref chặn điền hai lần (StrictMode chạy effect hai lần trước khi state kịp đổi).
  const applied = useRef(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!draftId || stopped) return
    const stop = (message: string) => {
      setStopped(true)
      toast.error(message)
      onClose()
    }
    if (draftQuery.isError) {
      const apiError = getApiError(draftQuery.error)
      if (apiError?.code === 'DRUG_LEAFLET_DRAFT_CLOSED') {
        void qc.invalidateQueries({ queryKey: ['drug-leaflet-drafts'], exact: true })
        stop(LEAFLET_DRAFT_CLOSED_MESSAGE)
      } else if (!applied.current) stop(apiError?.message ?? 'Không tải được bản nháp')
      return
    }
    const draft = draftQuery.data
    if (!draft || applied.current) return
    if (draft.status === 'FAILED') return stop(draft.error ?? 'Bản nháp đọc ảnh bị lỗi')
    if (draft.status === 'READY' && !draft.form) return stop('Không đọc được kết quả của bản nháp')
    if (draft.status !== 'READY' || !draft.form) return
    applied.current = true
    form.reset(fromLeafletDrugFields(draft.form.drug))
    setReady(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, stopped, draftQuery.isError, draftQuery.error, draftQuery.data])

  return {
    /** Đang mở bản nháp mà form chưa điền xong: drawer hiện khung chờ. */
    loading: draftId !== null && !ready,
    imageCount: draftQuery.data?.imageCount ?? 0,
    /** Lưu xong: thôi hỏi bản nháp (đã SAVED, GET giờ trả 1614 - không được báo nhầm "người khác đã lưu"). */
    finish: () => setStopped(true),
  }
}
