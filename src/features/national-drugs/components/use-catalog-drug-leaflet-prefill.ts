import { useEffect, useRef, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useCatalogDrugDetail } from '@/api/hooks/use-catalog-drugs-be'
import { LEAFLET_DRAFTS_KEY, useDrugLeafletDraft } from '@/api/hooks/use-drug-leaflet-drafts'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { LEAFLET_SECTION_KEYS } from './catalog-drug-field-groups'
import { emptyCatalogDrugForm, fromCatalogDrugDetail, type CatalogDrugFormValues } from './catalog-drug-form-schema'
import { mergeLeafletFieldsIntoDrugForm } from './merge-leaflet-fields-into-drug-form'

/** Báo khi bản nháp đã được người khác lưu / bỏ (1614) - dùng chung với lúc lưu. */
// eslint-disable-next-line react-refresh/only-export-components
export const LEAFLET_DRAFT_CLOSED_MESSAGE = 'Bản nháp đã được người khác lưu hoặc bỏ'

/**
 * `create`: thêm thuốc mới; `attach-update`: ghi vào thuốc tự thêm đích rồi gắn; `attach`: chỉ gắn (thuốc CSDL Dược,
 * hoặc không có quyền sửa thuốc).
 */
export type LeafletSaveMode = 'create' | 'attach' | 'attach-update'

type Options = {
  /** Bản nháp đang mở trong drawer thuốc; null = không điền từ tờ HDSD (hook không làm gì). */
  draftId: string | null
  form: UseFormReturn<CatalogDrugFormValues>
  /** Không mở được bản nháp (chưa duyệt, đã đóng, lỗi tải): đóng drawer. */
  onClose: () => void
}

/**
 * Điền form thuốc từ bản nháp tờ HDSD đã duyệt (một lần). Chưa trích được field thì form để điền tay. Thuốc đích là
 * thuốc đích có sẵn thì bắt đầu từ giá trị đang có của thuốc (`attach` chỉ đổ nội dung tờ HDSD vào form, thông tin thuốc giữ nguyên). Đã điền rồi mà lần hỏi lại lỗi tạm thì giữ form.
 */
export function useCatalogDrugLeafletPrefill({ draftId, form, onClose }: Options) {
  const qc = useQueryClient()
  // Đã lưu xong hoặc đã dừng: thôi hỏi chi tiết bản nháp.
  const [stopped, setStopped] = useState(false)
  const draftQuery = useDrugLeafletDraft(stopped ? null : draftId)
  const draft = draftQuery.data
  const canUpdate = useCan('product:update')
  const target = draft?.targetDrug ?? null
  const mode: LeafletSaveMode = !target ? 'create' : target.source === 'MANUAL' && canUpdate ? 'attach-update' : 'attach'
  const targetDetail = useCatalogDrugDetail(mode !== 'create' && target ? target.id : null)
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
        void qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY], exact: true })
        stop(LEAFLET_DRAFT_CLOSED_MESSAGE)
      } else if (!applied.current) stop(apiError?.message ?? 'Không tải được bản nháp')
      return
    }
    // Chờ bản mới nhất: cache từ màn đối chiếu có thể chưa có field vừa trích.
    if (!draft || applied.current || !draftQuery.isFetchedAfterMount) return
    if (draft.status !== 'APPROVED') return stop('Tờ HDSD chưa được duyệt')
    let base = emptyCatalogDrugForm()
    if (mode !== 'create') {
      if (targetDetail.isError) return stop('Không tải được thông tin thuốc')
      if (!targetDetail.data) return
      base = fromCatalogDrugDetail(targetDetail.data)
    }
    applied.current = true
    // `attach`: thẻ "Thông tin thuốc" là thuốc đích (chỉ đọc), chỉ nội dung tờ HDSD lấy từ field trích để người dùng sửa.
    form.reset(
      draft.form
        ? mergeLeafletFieldsIntoDrugForm(base, draft.form.drug, mode === 'attach' ? LEAFLET_SECTION_KEYS : undefined)
        : base,
    )
    setReady(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, stopped, draftQuery.isError, draftQuery.error, draftQuery.data, draftQuery.isFetchedAfterMount, targetDetail.data, targetDetail.isError])

  return {
    /** Đang mở bản nháp mà form chưa điền xong: drawer hiện khung chờ. */
    loading: draftId !== null && !ready,
    draft,
    mode,
    /** Lưu xong: thôi hỏi bản nháp (đã SAVED, GET giờ trả 1614 - không được báo nhầm "người khác đã lưu"). */
    finish: () => setStopped(true),
  }
}
