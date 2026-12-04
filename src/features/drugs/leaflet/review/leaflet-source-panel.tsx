import { useState } from 'react'
import { FileImage, FileText } from 'lucide-react'
import type { LeafletFile, LeafletFileKind } from '@/api/contract'
import { useLeafletFile } from '@/api/hooks/use-drug-leaflet-file'
import { cn } from '@/lib/utils'
import { LeafletOriginalViewer } from './leaflet-original-viewer'
import { LeafletZoomableImage } from './leaflet-zoomable-image'

type Props = {
  fileKind: LeafletFileKind
  files: LeafletFile[]
  pathOf: (index: number) => string
}

type EntryProps = { file: LeafletFile; isImage: boolean; path: string; selected: boolean; onSelect: () => void }

function FileEntry({ file, isImage, path, selected, onSelect }: EntryProps) {
  const thumbnail = useLeafletFile(isImage ? path : null)
  const Icon = isImage ? FileImage : FileText
  return (
    <button
      type='button'
      onClick={onSelect}
      aria-current={selected}
      title={file.name}
      className={cn(
        'hover:bg-muted/60 focus-visible:ring-ring/50 w-full space-y-1 rounded-md border p-1.5 text-start outline-none focus-visible:ring-[3px]',
        selected && 'border-primary bg-muted'
      )}
    >
      {thumbnail.url ? (
        <img src={thumbnail.url} alt='' className='aspect-square w-full rounded object-cover' />
      ) : (
        <span className='bg-muted flex aspect-square w-full items-center justify-center rounded'>
          <Icon className='text-muted-foreground size-6' />
        </span>
      )}
      <span className='block truncate text-xs'>{file.name}</span>
    </button>
  )
}

/** Khung file gốc của màn đối chiếu: danh sách file đã thêm bên trái, file đang chọn bên phải. */
export function LeafletSourcePanel({ fileKind, files, pathOf }: Props) {
  const [selected, setSelected] = useState(0)
  if (files.length === 0) return <p className='text-muted-foreground p-3 text-sm'>Chưa có file gốc.</p>
  const isImages = fileKind === 'IMAGES'
  const current = files[Math.min(selected, files.length - 1)]

  return (
    <div className='flex h-full min-h-0'>
      <ul aria-label='File đã thêm' className='w-24 shrink-0 space-y-2 overflow-y-auto border-r p-2 2xl:w-36'>
        {files.map((file, i) => (
          <li key={file.index}>
            <FileEntry
              file={file}
              isImage={isImages}
              path={pathOf(file.index)}
              selected={file.index === current.index}
              onSelect={() => setSelected(i)}
            />
          </li>
        ))}
      </ul>
      <div className='min-w-0 flex-1 p-2'>
        {isImages ? (
          // `key`: đổi ảnh thì mức phóng và vị trí về lại vừa khung.
          <LeafletZoomableImage key={current.index} path={pathOf(current.index)} alt={`Ảnh tờ HDSD ${current.name}`} />
        ) : (
          <LeafletOriginalViewer fill fileKind={fileKind} files={files} pathOf={pathOf} />
        )}
      </div>
    </div>
  )
}
