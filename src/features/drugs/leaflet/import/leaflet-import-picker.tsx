import { File as FileIcon, FileArchive, FileText, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { BYTES_PER_MIB, type LeafletUploadLimits } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LeafletFileDropzone } from '../leaflet-file-dropzone'
import { LeafletListPager } from '../leaflet-list-pager'
import { usePagedList } from '../use-paged-list'
import { LeafletImportPlanList } from './leaflet-import-plan-list'
import { LeafletImportStructure } from './leaflet-import-structure'
import { filterPicked, isZip, mergePicked, type ImportPlan } from './plan-leaflet-import'

type Props = {
  limits: LeafletUploadLimits
  files: File[]
  onFiles: (files: File[]) => void
  plan: ImportPlan | null
  reading: boolean
  error: string | null
  disabled: boolean
}

const PAGE_SIZE = 5
const ACCEPT = '.zip,application/zip,.pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** Khu chọn file của dialog nhập: hướng dẫn, ô chọn file (kéo-thả), giới hạn hiện hành và xem trước. */
export function LeafletImportPicker({ limits, files, onFiles, plan, reading, error, disabled }: Props) {
  const paged = usePagedList(files, PAGE_SIZE)

  const take = (list: FileList | null) => {
    if (!list || list.length === 0) return
    // Sao chép trước khi xoá giá trị input: FileList là đối tượng sống.
    const { accepted, rejected } = filterPicked(Array.from(list))
    if (rejected.length > 0) toast.error('Bỏ qua file không hợp lệ', { description: rejected.join('\n') })
    if (accepted.length > 0) onFiles(mergePicked(files, accepted))
  }

  const limitText = `Tối đa ${limits.maxImportLeaflets} thuốc và ${limits.maxImportLeaflets} file, tổng tối đa ${limits.maxImportMb} MiB, mỗi thuốc tối đa ${limits.maxImages} ảnh (${limits.maxImageMb} MiB mỗi ảnh), mỗi file PDF/DOCX tối đa ${limits.maxDocumentMb} MiB`

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto lg:grid lg:grid-cols-2 lg:grid-rows-1 lg:overflow-hidden'>
      <div className='min-w-0 space-y-3 lg:min-h-0 lg:overflow-y-auto lg:pe-1'>
        <LeafletImportStructure />
        <p className='text-muted-foreground text-xs'>{limitText}</p>
      </div>

      <div className='flex min-w-0 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:ps-1'>
      <LeafletFileDropzone
        compact={files.length > 0}
        accept={ACCEPT}
        multiple
        disabled={disabled}
        title={files.length > 0 ? 'Thêm file - kéo thả hoặc bấm' : 'Kéo thả hoặc bấm để chọn file ZIP, PDF, DOCX'}
        hint='Chọn nhiều lần được, file mới được thêm vào danh sách (file ở thư mục khác nhau cũng được)'
        onFiles={take}
      />

      {files.length > 0 && (
        <div className='space-y-2'>
          <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
            <p className='font-medium'>Đã chọn {files.length} file</p>
            <div className='flex items-center gap-2'>
              <LeafletListPager paged={paged} pageSize={PAGE_SIZE} className='px-0' />
              <Button type='button' variant='ghost' size='sm' disabled={disabled} onClick={() => onFiles([])}>
                <X className='size-4' /> Xoá tất cả
              </Button>
            </div>
          </div>
          <ul className={cn('divide-y rounded-md border text-sm', paged.pageCount > 1 && 'h-[11.5rem]')}>
            {paged.pageItems.map((f, i) => (
              <li key={`${f.name}-${f.size}-${f.lastModified}`} className='flex items-center gap-2 px-3 py-1.5'>
                {isZip(f.name) ? <FileArchive className='text-primary size-4 shrink-0' /> : /\.(pdf|docx)$/i.test(f.name) ? <FileText className='text-primary size-4 shrink-0' /> : <FileIcon className='size-4 shrink-0' />}
                <span className='min-w-0 flex-1 truncate' title={f.name}>{f.name}</span>
                <span className='text-muted-foreground shrink-0 text-xs'>{(f.size / BYTES_PER_MIB).toFixed(2)} MiB</span>
                <Button
                  type='button' variant='ghost' size='icon' className='size-6' disabled={disabled}
                  aria-label={`Xoá ${f.name}`} onClick={() => onFiles(files.filter((_, j) => j !== paged.offset + i))}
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
        </>
      )}
      </div>
    </div>
  )
}
