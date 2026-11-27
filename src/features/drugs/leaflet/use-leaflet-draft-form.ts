import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { DuplicateResolution, UpdateDrugInput } from '@/api/contract'
import { withResolution } from '@/api/adapters/be-manual-drug-payload'
import { useDrugLeafletDraft, type SaveDrugLeafletDraftInput } from '@/api/hooks/use-drug-leaflet-drafts'
import { getApiError } from '@/lib/get-api-error'
import type { DrugForm } from '../components/drug-form-inputs'
import { fromLeafletDraft } from '../components/drug-form-values'
import { useManufacturerByName } from '../components/use-apply-catalog-drug'
import { toRegistrationDuplicateError, type RegistrationDuplicateError } from './registration-duplicate-error'

const CLOSED_MESSAGE = 'Bản nháp đã được người khác lưu hoặc bỏ'
const RATING_REQUIRED = 'Chọn số sao trước khi lưu'

type Options = {
  /** Bản nháp đang mở trong drawer tạo; null = không phải nguồn bản nháp (hook không làm gì). */
  draftId: string | null
  form: DrugForm
  /** Tải ảnh sản phẩm + dựng body lưu (`useDrugFormPersist().buildLeafletInput`). */
  buildInput: (data: UpdateDrugInput, rating: number) => Promise<SaveDrugLeafletDraftInput>
  /** Gọi `POST /drug-leaflet-draft/:id/save` (`useDrugFormPersist().saveLeafletDraft`). */
  save: (id: string, input: SaveDrugLeafletDraftInput) => Promise<unknown>
  /** Đóng drawer (lưu xong, bản nháp đã đóng, không mở được bản nháp). */
  onDone: () => void
  /** Lỗi lưu không thuộc bản nháp (trùng mã hàng, ảnh...): drawer gắn vào ô hoặc toast như tạo thường. */
  onSaveError: (error: unknown) => void
}

/**
 * Nguồn điền sẵn "bản nháp tờ HDSD" của drawer tạo thuốc: tải bản nháp (READY mới điền form, PROCESSING thì chờ poll),
 * chấm sao, lưu qua `/drug-leaflet-draft/:id/save` và modal trùng số đăng ký (gửi lại cùng body kèm `resolution`).
 */
export function useLeafletDraftForm({ draftId, form, buildInput, save, onDone, onSaveError }: Options) {
  const qc = useQueryClient()
  // Đã lưu xong / bản nháp đóng / lỗi mở: thôi hỏi chi tiết bản nháp (đã SAVED thì GET trả 1614).
  const [closed, setClosed] = useState(false)
  const draftQuery = useDrugLeafletDraft(closed ? null : draftId)
  const { resolve: resolveManufacturer, ready: manufacturersReady } = useManufacturerByName()
  // Ref chặn điền form hai lần (StrictMode chạy effect hai lần trước khi state kịp đổi).
  const applied = useRef(false)
  const [ready, setReady] = useState(false)
  const saving = useRef(false)
  const [pending, setPending] = useState(false)
  const [rating, setRatingState] = useState(0)
  const [ratingError, setRatingError] = useState<string>()
  const [duplicate, setDuplicate] = useState<{ error: RegistrationDuplicateError; input: SaveDrugLeafletDraftInput } | null>(null)

  const stop = (message?: string) => {
    setClosed(true)
    setDuplicate(null)
    if (message) toast.error(message)
    onDone()
  }
  const closeAsTaken = () => {
    stop(CLOSED_MESSAGE)
    void qc.invalidateQueries({ queryKey: ['drug-leaflet-drafts'], exact: true })
  }

  useEffect(() => {
    if (!draftId || closed || saving.current) return
    if (draftQuery.isError) {
      const apiError = getApiError(draftQuery.error)
      if (apiError?.code === 'DRUG_LEAFLET_DRAFT_CLOSED') closeAsTaken()
      // Form đã điền mà lần hỏi lại lỗi tạm (OCR tắt, mạng): giữ form đang sửa, lưu sẽ tự báo lỗi nếu có.
      else if (!applied.current) stop(apiError?.message ?? 'Không tải được bản nháp')
      return
    }
    const draft = draftQuery.data
    if (!draft || applied.current) return
    if (draft.status === 'FAILED' || (draft.status === 'READY' && !draft.form)) {
      stop(draft.status === 'FAILED' ? (draft.error ?? 'Bản nháp đọc ảnh bị lỗi') : 'Không đọc được kết quả của bản nháp')
      return
    }
    // PROCESSING: chờ lần hỏi lại; đợi danh sách hãng để ghép theo tên không tạo trùng hãng.
    if (draft.status !== 'READY' || !draft.form || !manufacturersReady) return
    applied.current = true
    form.reset(fromLeafletDraft(draft.form))
    setReady(true)
    const name = draft.form.drug.manufacturerName?.trim()
    if (!name) return
    resolveManufacturer(name)
      .then((m) => {
        form.setValue('manufacturerId', m.id, { shouldDirty: true })
        form.setValue('manufacturer', m.name, { shouldDirty: true })
      })
      .catch(() => toast.warning(`Không thêm được hãng "${name}" - chọn tay`))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, closed, draftQuery.isError, draftQuery.error, draftQuery.data, manufacturersReady])

  const finish = () => {
    setDuplicate(null)
    setClosed(true)
    toast.success('Đã lưu thuốc từ bản nháp')
    onDone()
  }

  /** 1614 -> báo và đóng; 1616/1617 -> mở modal trùng số đăng ký; lỗi khác (kể cả PRODUCT_HAS_STOCK) -> drawer xử lý. */
  const handleError = (error: unknown, input?: SaveDrugLeafletDraftInput) => {
    const dup = toRegistrationDuplicateError(error)
    if (getApiError(error)?.code === 'DRUG_LEAFLET_DRAFT_CLOSED') closeAsTaken()
    else if (dup && input) setDuplicate({ error: dup, input })
    else {
      setDuplicate(null)
      onSaveError(error)
    }
  }

  /** Dựng body rồi lưu; chặn bấm đúp (lần gửi thứ hai sẽ nhận 1614 và báo nhầm "người khác đã lưu"). */
  const send = async (makeInput: () => Promise<SaveDrugLeafletDraftInput>) => {
    if (!draftId || saving.current) return
    saving.current = true
    setPending(true)
    // Giữ body đã dựng để lỗi trùng số đăng ký gửi lại được mà không tải ảnh lần nữa.
    let input: SaveDrugLeafletDraftInput | undefined
    try {
      input = await makeInput()
      await save(draftId, input)
      finish()
    } catch (error) {
      handleError(error, input)
    } finally {
      saving.current = false
      setPending(false)
    }
  }

  /** Lưu lần đầu từ form đã hợp lệ: bắt buộc chấm sao. */
  const submit = async (data: UpdateDrugInput) => {
    if (!rating) {
      setRatingError(RATING_REQUIRED)
      return
    }
    await send(() => buildInput(data, rating))
  }

  /** Modal trùng số đăng ký chọn cách xử lý: gửi lại đúng body cũ kèm `resolution` (LINK_DQG bỏ `isControlled`). */
  const resolve = (resolution: DuplicateResolution) => {
    const input = duplicate?.input
    if (input) void send(async () => withResolution(input, resolution))
  }

  return {
    /** Đang mở nguồn bản nháp nhưng form chưa điền xong: drawer hiện khung chờ. */
    loading: draftId !== null && !ready,
    imageCount: draftQuery.data?.imageCount ?? 0,
    pending,
    rating,
    setRating: (value: number) => {
      setRatingState(value)
      setRatingError(undefined)
    },
    ratingError,
    /** Form không hợp lệ: báo luôn thiếu sao để người dùng sửa một lần. */
    markRatingIfMissing: () => { if (!rating) setRatingError(RATING_REQUIRED) },
    submit,
    duplicateDialog: {
      error: duplicate?.error ?? null,
      pending,
      onResolve: resolve,
      onCancel: () => setDuplicate(null),
    },
  }
}
