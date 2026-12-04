import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, ScanText } from 'lucide-react'
import { toast } from 'sonner'
import {
  useCreateDrugLeafletDraft, useDrugLeafletDraft, useLeafletUploadLimits, useRetryDrugLeafletDraft,
} from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { LeafletDropzone } from './leaflet-dropzone'
import { LeafletFileList } from './leaflet-file-list'
import { leafletErrorMessage } from './leaflet-error-message'
import { LEAFLET_ACCEPT, validateLeafletFiles } from './leaflet-file-validation'
import { LeafletReadStatus } from './leaflet-read-status'
import { LeafletUploadLimitsStatus } from './leaflet-upload-limits-status'
import { unwatchLeafletDraft, watchLeafletDraft } from './use-leaflet-ready-toast'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Bản nháp READY trong lúc dialog mở: sang màn đối chiếu. */
  onOpenDraft: (draftId: string) => void
  /** Tải tờ HDSD cho một thuốc đã có. */
  targetDrugId?: string
}

/** Chọn ảnh/tài liệu HDSD theo giới hạn trong cài đặt, gửi lên rồi chờ trích text; READY thì sang màn đối chiếu. */
export function LeafletUploadDialog({ open, onOpenChange, onOpenDraft: openDraft, targetDrugId }: Props) {
  const [files, setFiles] = useState<File[]>([])
  const [draftId, setDraftId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const create = useCreateDrugLeafletDraft()
  const retry = useRetryDrugLeafletDraft()
  const draft = useDrugLeafletDraft(open ? draftId : null)
  const status = draft.data?.status

  const limitsQuery = useLeafletUploadLimits(open && draftId === null)
  const limits = limitsQuery.data
  const validation = useMemo(() => (limits ? validateLeafletFiles(files, limits) : null), [files, limits])
  const errorMap = useMemo(() => new Map(validation?.errors.map((e) => [e.file, e.reason] as const)), [validation])
  // Không gửi theo giới hạn cũ trong cache khi đang làm mới hoặc làm mới lỗi.
  const limitsReady = !limitsQuery.isFetching && !limitsQuery.isError
  const canSubmit =
    limitsReady && validation !== null && !validation.general && validation.errors.length === 0 && !create.isPending

  const reset = () => {
    if (draftId) unwatchLeafletDraft(draftId)
    setFiles([])
    setDraftId(null)
    setSubmitError(null)
    setDragging(false)
  }

  // Bản nháp READY trong lúc dialog mở: đóng dialog và sang màn đối chiếu (như nút "Mở").
  useEffect(() => {
    if (open && draftId && status === 'READY') {
      reset()
      onOpenChange(false)
      openDraft(draftId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draftId, status])

  const handleClose = (next: boolean) => {
    // Đang gửi thì không cho đóng, tránh onSuccess đặt draftId sau khi đã reset.
    if (!next && create.isPending) return
    onOpenChange(next)
    if (!next) reset()
  }

  const addFiles = (list: FileList | null) => {
    if (!list) return
    setSubmitError(null)
    // Sao chép trước khi xoá giá trị input: FileList là đối tượng sống, Chrome có thể làm rỗng nó.
    const picked = Array.from(list)
    setFiles((prev) => [...prev, ...picked])
    if (inputRef.current) inputRef.current.value = ''
  }

  const submit = () => {
    setSubmitError(null)
    create.mutate({ files, targetDrugId }, {
      onSuccess: ({ id }) => {
        watchLeafletDraft(id)
        setDraftId(id)
      },
      onError: (e) => {
        setSubmitError(leafletErrorMessage(e))
        // Admin có thể vừa hạ giới hạn: lấy lại để danh sách file báo đúng chỗ vượt.
        void limitsQuery.refetch()
      },
    })
  }

  const doRetry = () => {
    if (!draftId) return
    retry.mutate(draftId, { onError: (e) => toast.error(leafletErrorMessage(e)) })
  }

  const pick = () => inputRef.current?.click()
  // Chỉ nhận thả file khi còn ở bước chọn file, đã có giới hạn và không đang gửi.
  const canDrop = draftId === null && !!limits && !create.isPending

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className='sm:max-w-xl'
        // Nhận kéo-thả trên toàn dialog; luôn chặn mặc định để thả lệch không làm trình duyệt mở file, mất trang.
        onDragOver={(e) => {
          e.preventDefault()
          if (canDrop) setDragging(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (canDrop && e.dataTransfer.files.length) addFiles(e.dataTransfer.files)
        }}
      >
        <DialogHeader className='text-start'>
          <DialogTitle>{targetDrugId ? 'Tải tờ HDSD' : 'Nhập từ Ảnh/Tài liệu HDSD'}</DialogTitle>
          <DialogDescription>
            Tải ảnh, PDF hoặc DOCX của tờ hướng dẫn sử dụng. Đọc xong bạn đối chiếu và duyệt nội dung.
          </DialogDescription>
        </DialogHeader>

        {draftId === null ? (
          <div className='min-w-0 space-y-3'>
            <input
              ref={inputRef}
              type='file'
              multiple
              accept={LEAFLET_ACCEPT}
              className='hidden'
              onChange={(e) => addFiles(e.target.files)}
            />
            {limits &&
              (files.length === 0 ? (
                <LeafletDropzone dragging={dragging} onPick={pick} limits={limits} />
              ) : (
                <div className={dragging ? 'ring-primary rounded-lg ring-2 ring-offset-4' : undefined}>
                  <LeafletFileList
                    files={files}
                    maxImages={limits.maxImages}
                    errorOf={(f) => errorMap.get(f)}
                    onRemove={(f) => setFiles((prev) => prev.filter((x) => x !== f))}
                    onClear={() => setFiles([])}
                    onAdd={pick}
                    disabled={create.isPending}
                  />
                </div>
              ))}
            {(!limits || limitsQuery.isError) && (
              <LeafletUploadLimitsStatus
                failed={limitsQuery.isError}
                retrying={limitsQuery.isFetching}
                onRetry={() => void limitsQuery.refetch()}
              />
            )}
            {files.length > 0 && validation?.general && <p className='text-destructive text-sm'>{validation.general}</p>}
            {submitError && <p className='text-destructive text-sm'>{submitError}</p>}
          </div>
        ) : (
          <LeafletReadStatus failed={status === 'FAILED'} error={draft.data?.error} />
        )}

        <DialogFooter>
          {draftId === null ? (
            <>
              <Button variant='outline' disabled={create.isPending} onClick={() => handleClose(false)}>Huỷ</Button>
              <Button disabled={!canSubmit} onClick={submit}>
                {create.isPending ? <Loader2 className='size-4 animate-spin' /> : <ScanText className='size-4' />}
                {files.length > 0 ? `Đọc ${files.length} file` : 'Đọc file'}
              </Button>
            </>
          ) : (
            <>
              <Button variant='outline' onClick={() => handleClose(false)}>Đóng, xem sau</Button>
              {status === 'FAILED' && (
                <Button disabled={retry.isPending} onClick={doRetry}>Thử lại</Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
