import { useRef, useState } from 'react'
import { File as FileIcon, FileArchive, FileText, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { BYTES_PER_MIB, type LeafletUploadLimits } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LeafletImportPlanList } from './leaflet-import-plan-list'
import { LeafletImportStructure } from './leaflet-import-structure'
import { filterPicked, isZip, mergePicked, type ImportPlan, type ImportTab } from './plan-leaflet-import'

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

  const take = (list: FileList | null) => {
    if (!list || list.length === 0) return
    // Sao chép trước khi xoá giá trị input: FileList là đối tượng sống.
    const { accepted, rejected } = filterPicked(Array.from(list), tab)
    if (rejected.length > 0) toast.error('Bỏ qua file không hợp lệ', { description: rejected.join('\n') })
    if (accepted.length > 0) onFiles(mergePicked(files, accepted))
  }

  const limitText =
    tab === 'images'
      ? `Tối đa ${limits.maxImportLeaflets} thuốc và ${limits.maxImportLeaflets} file, tổng tối đa ${limits.maxImportMb} MiB, mỗi thuốc tối đa ${limits.maxImages} ảnh (${limits.maxImageMb} MiB mỗi ảnh)`
      : `Tối đa ${limits.maxImportLeaflets} thuốc và ${limits.maxImportLeaflets} file, tổng tối đa ${limits.maxImportMb} MiB, mỗi file tối đa ${limits.maxDocumentMb} MiB`

  return (
    <div className='min-w-0 space-y-3'>
      <LeafletImportStructure tab={tab} />
      <p className='text-muted-foreground text-xs'>{limitText}</p>

      <input
        ref={inputRef}
        type='file'
        multiple
        accept={ACCEPT[tab]}
        className='hidden'
        onChange={(e) => {
          take(e.target.files)
          // Đặt lại để chọn lại đúng file vừa chọn (sau khi xoá) vẫn kích hoạt onChange.
          e.target.value = ''
        }}
      />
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
          {tab === 'images' ? 'Kéo thả hoặc bấm để chọn file ZIP' : 'Kéo thả hoặc bấm để chọn ZIP, PDF, DOCX'}
        </span>
        <span className='text-muted-foreground text-xs'>
          Chọn nhiều lần được, file mới được thêm vào danh sách (file ở thư mục khác nhau cũng được)
        </span>
      </button>

      {files.length > 0 && (
        <div className='space-y-2'>
          <div className='flex items-center justify-between gap-2 text-sm'>
            <p className='font-medium'>Đã chọn {files.length} file</p>
            <Button type='button' variant='ghost' size='sm' disabled={disabled} onClick={() => onFiles([])}>
              <X className='size-4' /> Xoá tất cả
            </Button>
          </div>
          <ul className='max-h-40 divide-y overflow-y-auto rounded-md border text-sm'>
            {files.map((f, i) => (
              <li key={`${f.name}-${f.size}-${f.lastModified}`} className='flex items-center gap-2 px-3 py-1.5'>
                {isZip(f.name) ? <FileArchive className='text-primary size-4 shrink-0' /> : /\.(pdf|docx)$/i.test(f.name) ? <FileText className='text-primary size-4 shrink-0' /> : <FileIcon className='size-4 shrink-0' />}
                <span className='min-w-0 flex-1 truncate' title={f.name}>{f.name}</span>
                <span className='text-muted-foreground shrink-0 text-xs'>{(f.size / BYTES_PER_MIB).toFixed(2)} MiB</span>
                <Button
                  type='button' variant='ghost' size='icon' className='size-6' disabled={disabled}
                  aria-label={`Xoá ${f.name}`} onClick={() => onFiles(files.filter((_, j) => j !== i))}
                >
                  <X className='size-4' />
                </Button>
              </li>
            ))}
          </ul>
          {plan && (
            <p className='text-muted-foreground text-xs'>
              {plan.fileCount} file - {(plan.totalBytes / BYTES_PER_MIB).toFixed(1)} MiB / giới hạn {limits.maxImportMb} MiB -{' '}
              {plan.count} thuốc / giới hạn {limits.maxImportLeaflets}
            </p>
          )}
        </div>
      )}

      {reading && (
        <p role='status' className='text-muted-foreground flex items-center gap-2 text-sm'>
          <Loader2 className='size-4 animate-spin' /> Đang đọc danh sách trong ZIP...
        </p>
      )}
      {error && <p className='text-destructive text-sm'>{error}</p>}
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
