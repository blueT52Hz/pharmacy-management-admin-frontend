import { useRef, useState } from 'react'
import { FileArchive, Loader2, X } from 'lucide-react'
import type { LeafletUploadLimits } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LeafletImportPlanList } from './leaflet-import-plan-list'
import { LeafletImportStructure } from './leaflet-import-structure'
import type { ImportPlan, ImportTab } from './plan-leaflet-import'

type Props = {
  tab: ImportTab
  limits: LeafletUploadLimits
  files: File[]
  onFiles: (files: File[]) => void
  plan: ImportPlan | null
  reading: boolean
  error: string | null
  disabled: boolean
}

const ACCEPT: Record<ImportTab, string> = {
  images: '.zip,application/zip',
  documents: '.zip,application/zip,.pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

/** Một tab của dialog nhập: hướng dẫn, ô chọn file (kéo-thả), giới hạn hiện hành và xem trước. */
export function LeafletImportTab({ tab, limits, files, onFiles, plan, reading, error, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const multiple = tab === 'documents'

  const take = (list: FileList | null) => {
    if (!list || list.length === 0) return
    // Sao chép trước khi xoá giá trị input: FileList là đối tượng sống.
    const picked = Array.from(list)
    onFiles(multiple ? picked : picked.slice(0, 1))
    if (inputRef.current) inputRef.current.value = ''
  }

  const limitText =
    tab === 'images'
      ? `Tối đa ${limits.maxImportLeaflets} thuốc, ZIP tối đa ${limits.maxImportMb} MiB, mỗi thuốc tối đa ${limits.maxImages} ảnh (${limits.maxImageMb} MiB mỗi ảnh)`
      : `Tối đa ${limits.maxImportLeaflets} thuốc, ZIP hoặc tổng file tối đa ${limits.maxImportMb} MiB, mỗi file tối đa ${limits.maxDocumentMb} MiB`

  return (
    <div className='min-w-0 space-y-3'>
      <LeafletImportStructure tab={tab} />
      <p className='text-muted-foreground text-xs'>{limitText}</p>

      <input ref={inputRef} type='file' multiple={multiple} accept={ACCEPT[tab]} className='hidden' onChange={(e) => take(e.target.files)} />
      <button
        type='button'
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (!disabled) take(e.dataTransfer.files)
        }}
        className={cn(
          'hover:border-primary/60 hover:bg-primary/5 flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center text-sm transition-colors disabled:opacity-50',
          dragging && 'border-primary bg-primary/10',
        )}
      >
        <FileArchive className='text-primary size-6' />
        <span className='font-medium'>
          {files.length > 0 ? 'Chọn lại' : tab === 'images' ? 'Kéo thả hoặc bấm để chọn file ZIP' : 'Kéo thả hoặc bấm để chọn ZIP, hoặc nhiều file PDF/DOCX'}
        </span>
      </button>

      {files.length > 0 && (
        <div className='flex items-start justify-between gap-2 text-sm'>
          <p className='text-muted-foreground min-w-0 break-words'>
            {files.length === 1 ? files[0].name : `Đã chọn ${files.length} file`}
          </p>
          <Button type='button' variant='ghost' size='sm' disabled={disabled} onClick={() => onFiles([])}>
            <X className='size-4' /> Bỏ chọn
          </Button>
        </div>
      )}

      {reading && (
        <p role='status' className='text-muted-foreground flex items-center gap-2 text-sm'>
          <Loader2 className='size-4 animate-spin' /> Đang đọc danh sách trong ZIP...
        </p>
      )}
      {files.length > 0 && error && <p className='text-destructive text-sm'>{error}</p>}
      {plan && (
        <>
          <LeafletImportPlanList plan={plan} />
          {plan.blockers.map((b) => <p key={b} className='text-destructive text-sm'>{b}</p>)}
          {plan.hints.map((h) => <p key={h} className='text-muted-foreground text-sm'>{h}</p>)}
        </>
      )}
    </div>
  )
}
