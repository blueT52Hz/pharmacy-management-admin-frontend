import { Download } from 'lucide-react'
import type { LeafletFile, LeafletFileKind } from '@/api/contract'
import { useLeafletFile } from '@/api/hooks/use-drug-leaflet-file'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LeafletImageViewer } from '../leaflet-image-viewer'
import { LeafletDocxViewer } from './leaflet-docx-viewer'

type Props = {
  fileKind: LeafletFileKind
  files: LeafletFile[]
  /** Đường API của file theo chỉ số (bản nháp hoặc version). */
  pathOf: (index: number) => string
}

/** PDF hiện bằng trình xem của trình duyệt, DOCX bằng `docx-preview`; cả hai kèm nút tải file gốc. */
function DocumentViewer({ fileKind, file, path }: { fileKind: LeafletFileKind; file: LeafletFile; path: string }) {
  const { url, blob, isError } = useLeafletFile(path)
  if (isError) return <p role='alert' className='text-destructive text-sm'>Không tải được file gốc.</p>
  if (!url || !blob) return <Skeleton className='h-96' />
  return (
    <div className='space-y-2'>
      <Button asChild variant='outline' size='sm'>
        <a href={url} download={file.name}><Download className='size-4' /> Tải {file.name}</a>
      </Button>
      {fileKind === 'PDF'
        ? <iframe src={url} title={file.name} className='h-[70svh] w-full rounded-md border' />
        : <div className='max-h-[70svh] overflow-auto'><LeafletDocxViewer blob={blob} /></div>}
    </div>
  )
}

/** File gốc của tờ HDSD, đặt cạnh ô sửa text hoặc form thuốc để đối chiếu. */
export function LeafletOriginalViewer({ fileKind, files, pathOf }: Props) {
  if (files.length === 0) return <p className='text-muted-foreground text-sm'>Chưa có file gốc.</p>
  if (fileKind === 'IMAGES') return <LeafletImageViewer source={{ paths: files.map((f) => pathOf(f.index)) }} />
  return <DocumentViewer fileKind={fileKind} file={files[0]} path={pathOf(files[0].index)} />
}
