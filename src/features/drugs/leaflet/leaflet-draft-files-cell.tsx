import { FileImage, FileText, TriangleAlert } from 'lucide-react'
import type { DrugLeafletDraftSummary } from '@/api/contract'
import { leafletDraftFilePath, useLeafletFile } from '@/api/hooks/use-drug-leaflet-file'
import { textEmptyMessage } from './leaflet-text-empty-message'

/** Mỗi ảnh thu nhỏ là một lần tải file gốc nên chỉ hiện vài ảnh đầu, còn lại gộp vào ô "+N". */
const MAX_THUMBNAILS = 3
const TILE = 'bg-muted flex size-12 shrink-0 items-center justify-center rounded border'

function Thumbnail({ path, alt }: { path: string; alt: string }) {
  const { url } = useLeafletFile(path)
  if (url) return <img src={url} alt={alt} className='size-12 shrink-0 rounded border object-cover' />
  return <span className={TILE}><FileImage className='text-muted-foreground size-5' /></span>
}

/** Cột "Tài liệu" của bảng bản nháp: vài ảnh đầu (hoặc biểu tượng tài liệu), số lượng và tên các file. */
export function LeafletDraftFilesCell({ draft }: { draft: DrugLeafletDraftSummary }) {
  const isImages = draft.fileKind === 'IMAGES'
  const count = isImages ? draft.files.length || draft.imageCount : 1
  const shown = isImages ? Math.min(count, MAX_THUMBNAILS) : 0
  const names = draft.files.map((file) => file.name).join(', ')

  return (
    <div className='flex items-center gap-3'>
      <div className='flex shrink-0 gap-1'>
        {isImages ? (
          Array.from({ length: shown }, (_, i) => (
            <Thumbnail key={i} path={leafletDraftFilePath(draft.id, i)} alt={draft.files[i]?.name ?? `Ảnh ${i + 1}`} />
          ))
        ) : (
          <span className={TILE}><FileText className='text-muted-foreground size-5' /></span>
        )}
        {isImages && count > shown && (
          <span className={`${TILE} text-muted-foreground text-xs font-medium tabular-nums`}>+{count - shown}</span>
        )}
      </div>
      <div className='min-w-0'>
        <p className='font-medium'>
          {isImages ? `${count} ảnh` : draft.fileKind === 'TEXT' ? 'Text dán' : draft.fileKind}
        </p>
        {names && <p className='text-muted-foreground max-w-52 truncate text-xs' title={names}>{names}</p>}
        {draft.sourceName && (
          <p className='text-muted-foreground max-w-52 truncate text-xs' title={`Nguồn: ${draft.sourceName}`}>
            Nguồn: {draft.sourceName}
          </p>
        )}
        {draft.textEmpty && (
          <p className='mt-1 flex max-w-64 items-start gap-1 text-xs break-words whitespace-normal text-amber-700 dark:text-amber-400'>
            <TriangleAlert className='mt-0.5 size-3.5 shrink-0' />
            <span>{textEmptyMessage(draft.fileKind)}</span>
          </p>
        )}
      </div>
    </div>
  )
}
