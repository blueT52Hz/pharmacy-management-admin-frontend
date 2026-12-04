import { useState } from 'react'
import { toast } from 'sonner'
import type { ApproveLeafletInput, DrugLeafletDraftDetail, LeafletTextEvaluation } from '@/api/contract'
import { useApproveLeafletDraft, useSaveLeafletText } from '@/api/hooks/use-drug-leaflet-review'
import { getApiError } from '@/lib/get-api-error'
import { leafletErrorMessage } from '../leaflet-error-message'

export type LeafletEvaluation = Pick<ApproveLeafletInput, 'rating' | 'errorTags' | 'note'>

/**
 * Trạng thái sửa text của màn đối chiếu. `text` và `revision` chỉ lấy từ server lúc mở màn: các lần hỏi lại (chờ trích
 * field) không được đè nội dung đang gõ, cũng không được âm thầm nhận `revision` mới của người khác.
 */
export function useLeafletReview(draft: DrugLeafletDraftDetail, reload: () => Promise<DrugLeafletDraftDetail | undefined>) {
  const initial = draft.editedText ?? draft.rawText ?? ''
  const [text, setText] = useState(initial)
  const [savedText, setSavedText] = useState(initial)
  const [revision, setRevision] = useState(draft.revision)
  const [evaluated, setEvaluated] = useState<{ text: string; result: LeafletTextEvaluation } | null>(null)
  /** Người khác đã sửa bản nháp (1632): giữ nội dung đang gõ để sao chép, chờ người dùng chọn tải bản mới. */
  const [conflict, setConflict] = useState(false)
  const save = useSaveLeafletText(draft.id)
  const approve = useApproveLeafletDraft(draft.id)

  const onError = (error: unknown) => {
    if (getApiError(error)?.code === 'DRUG_LEAFLET_REVISION_CONFLICT') {
      setConflict(true)
      void reload()
    }
    toast.error(leafletErrorMessage(error))
  }

  const evaluate = () => {
    const sent = text
    save.mutate(
      { text: sent, revision },
      {
        onSuccess: (result) => {
          setRevision(result.revision)
          setSavedText(sent)
          setEvaluated({ text: sent, result })
        },
        onError,
      },
    )
  }

  const submitApproval = (evaluation: LeafletEvaluation) => {
    approve.mutate(
      { ...evaluation, text, revision },
      {
        onSuccess: (next) => {
          setRevision(next.revision)
          setText(next.editedText ?? text)
          setSavedText(next.editedText ?? text)
          toast.success('Đã duyệt tờ HDSD')
        },
        onError,
      },
    )
  }

  const takeServerVersion = async () => {
    const latest = await reload()
    if (!latest) return
    const next = latest.editedText ?? latest.rawText ?? ''
    setText(next)
    setSavedText(next)
    setRevision(latest.revision)
    setEvaluated(null)
    setConflict(false)
  }

  return {
    text,
    setText,
    dirty: text !== savedText,
    /** Chỉ số của đúng nội dung đang gõ; sửa tiếp thì phải đánh giá lại. */
    evaluation: evaluated && evaluated.text === text ? evaluated.result : null,
    evaluate,
    evaluating: save.isPending,
    submitApproval,
    approving: approve.isPending,
    conflict,
    takeServerVersion,
  }
}
