import { Download } from 'lucide-react'
import type { LeafletFile, LeafletFileKind } from '@/api/contract'
import { useLeafletFile } from '@/api/hooks/use-drug-leaflet-file'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LeafletImageViewer } from '../leaflet-image-viewer'
import { LeafletDocxViewer } from './leaflet-docx-viewer'

type Props = {
  fileKind: LeafletFileKind
  files: LeafletFile[]
  /** Đường API của file theo chỉ số (bản nháp hoặc version). */
  pathOf: (index: number) => string
  /** PDF / DOCX lấp đầy chiều cao khung chứa (màn đối chiếu) thay vì cao theo màn hình. */
  fill?: boolean
}

type DocumentProps = { fileKind: LeafletFileKind; file: LeafletFile; path: string; fill?: boolean }

/** PDF hiện bằng trình xem của trình duyệt, DOCX bằng `docx-preview`; cả hai kèm nút tải file gốc. */
function DocumentViewer({ fileKind, file, path, fill }: DocumentProps) {
  const { url, blob, isError } = useLeafletFile(path)
  if (isError) return <p role='alert' className='text-destructive text-sm'>Không tải được file gốc.</p>
  if (!url || !blob) return <Skeleton className={fill ? 'h-full' : 'h-96'} />
  return (
    <div className={cn('flex flex-col gap-2', fill && 'h-full')}>
      <Button asChild variant='outline' size='sm' className='max-w-full self-start'>
        <a href={url} download={file.name}><Download className='size-4' /> <span className='truncate'>Tải {file.name}</span></a>
      </Button>
      {fileKind === 'PDF'
        ? <iframe src={url} title={file.name} className={cn('w-full rounded-md border', fill ? 'min-h-0 flex-1' : 'h-[70svh]')} />
        : <div className={cn('overflow-auto', fill ? 'min-h-0 flex-1' : 'max-h-[70svh]')}><LeafletDocxViewer blob={blob} /></div>}
    </div>
  )
}

/** File gốc của tờ HDSD, đặt cạnh ô sửa text hoặc form thuốc để đối chiếu. */
export function LeafletOriginalViewer({ fileKind, files, pathOf, fill }: Props) {
  if (files.length === 0) return <p className='text-muted-foreground text-sm'>Chưa có file gốc.</p>
  if (fileKind === 'IMAGES') return <LeafletImageViewer source={{ paths: files.map((f) => pathOf(f.index)) }} />
  return <DocumentViewer fileKind={fileKind} file={files[0]} path={pathOf(files[0].index)} fill={fill} />
}
