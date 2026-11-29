import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import {
  useCreateDrugLeafletDraft, useDrugLeafletDraft, useRetryDrugLeafletDraft,
} from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { LeafletFileList } from './leaflet-file-list'
import { leafletErrorMessage } from './leaflet-error-message'
import { LEAFLET_ACCEPT, validateLeafletFiles } from './leaflet-file-validation'
import { unwatchLeafletDraft, watchLeafletDraft } from './use-leaflet-ready-toast'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Bản nháp READY trong lúc dialog mở: mở drawer thêm thuốc điền từ bản nháp. */
  onOpenDraft: (draftId: string) => void
}

/** Chọn 1-20 ảnh HDSD, gửi lên rồi chờ OCR; READY thì tự mở drawer thêm thuốc đã điền sẵn. */
export function LeafletUploadDialog({ open, onOpenChange, onOpenDraft: openDraft }: Props) {
  const [files, setFiles] = useState<File[]>([])
  const [draftId, setDraftId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const create = useCreateDrugLeafletDraft()
  const retry = useRetryDrugLeafletDraft()
  const draft = useDrugLeafletDraft(open ? draftId : null)
  const status = draft.data?.status

  const validation = useMemo(() => validateLeafletFiles(files), [files])
  const errorMap = useMemo(() => new Map(validation.errors.map((e) => [e.file, e.reason])), [validation])
  const canSubmit = !validation.general && validation.errors.length === 0 && !create.isPending

  const reset = () => {
    if (draftId) unwatchLeafletDraft(draftId)
    setFiles([])
    setDraftId(null)
    setSubmitError(null)
  }

  // Bản nháp READY trong lúc dialog mở: đóng dialog và mở drawer (như nút "Mở").
  useEffect(() => {
    if (open && draftId && status === 'READY') {
      openDraft(draftId)
      reset()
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
    create.mutate(files, {
      onSuccess: ({ id }) => {
        watchLeafletDraft(id)
        setDraftId(id)
      },
      onError: (e) => setSubmitError(leafletErrorMessage(e)),
    })
  }

  const doRetry = () => {
    if (!draftId) return
    retry.mutate(draftId, { onError: (e) => toast.error(leafletErrorMessage(e)) })
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Nhập thuốc từ ảnh HDSD</DialogTitle>
          <DialogDescription>
            Tải 1-20 ảnh tờ hướng dẫn sử dụng (JPEG, PNG, WebP, HEIC; mỗi ảnh tối đa 5 MB). Đọc xong sẽ tự điền form thuốc.
          </DialogDescription>
        </DialogHeader>

        {draftId === null ? (
          <div className='space-y-3'>
            <input
              ref={inputRef}
              type='file'
              multiple
              accept={LEAFLET_ACCEPT}
              className='hidden'
              onChange={(e) => addFiles(e.target.files)}
            />
            <Button type='button' variant='outline' disabled={create.isPending} onClick={() => inputRef.current?.click()}>
              <Upload className='size-4' /> Chọn ảnh
            </Button>
            {files.length > 0 && (
              <LeafletFileList
                files={files}
                errorOf={(f) => errorMap.get(f)}
                onRemove={(f) => setFiles((prev) => prev.filter((x) => x !== f))}
                disabled={create.isPending}
              />
            )}
            {files.length > 0 && validation.general && <p className='text-destructive text-sm'>{validation.general}</p>}
            {submitError && <p className='text-destructive text-sm'>{submitError}</p>}
          </div>
        ) : status === 'FAILED' ? (
          <div className='space-y-2'>
            <p className='text-destructive text-sm'>{draft.data?.error ?? 'Không đọc được ảnh.'}</p>
          </div>
        ) : (
          <div className='text-muted-foreground flex items-center gap-2 py-4 text-sm'>
            <Loader2 className='size-4 animate-spin' /> Đang đọc ảnh...
          </div>
        )}

        <DialogFooter>
          {draftId === null ? (
            <>
              <Button variant='outline' disabled={create.isPending} onClick={() => handleClose(false)}>Hủy</Button>
              <Button disabled={!canSubmit} onClick={submit}>
                {create.isPending && <Loader2 className='size-4 animate-spin' />} Gửi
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
