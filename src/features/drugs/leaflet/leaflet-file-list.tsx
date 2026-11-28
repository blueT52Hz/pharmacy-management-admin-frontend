import { useEffect, useState } from 'react'
import { FileImage, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isHeicFile } from './leaflet-file-validation'

type Props = {
  files: File[]
  /** File lỗi -> lý do (so sánh theo tham chiếu File). */
  errorOf: (file: File) => string | undefined
  onRemove: (file: File) => void
  disabled?: boolean
}

/** Xem trước bằng object URL; HEIC trình duyệt không vẽ được nên chỉ hiện tên. */
function Thumb({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null)
  const heic = isHeicFile(file)
  useEffect(() => {
    if (heic) return
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file, heic])
  return url ? (
    <img src={url} alt={file.name} className='size-12 shrink-0 rounded border object-cover' />
  ) : (
    <div className='bg-muted flex size-12 shrink-0 items-center justify-center rounded border'>
      <FileImage className='text-muted-foreground size-5' />
    </div>
  )
}

/** Danh sách file đã chọn, báo lỗi theo từng file. */
export function LeafletFileList({ files, errorOf, onRemove, disabled }: Props) {
  return (
    <ul className='max-h-64 space-y-2 overflow-y-auto'>
      {files.map((file, i) => {
        const reason = errorOf(file)
        return (
          <li key={`${file.name}-${file.size}-${i}`} className='flex items-center gap-3'>
            <Thumb file={file} />
            <div className='min-w-0 flex-1'>
              <p className='truncate text-sm'>{file.name}</p>
              <p className={reason ? 'text-destructive text-xs' : 'text-muted-foreground text-xs'}>
                {reason ?? `${(file.size / 1024 / 1024).toFixed(2)} MB`}
              </p>
            </div>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              disabled={disabled}
              aria-label={`Bỏ ${file.name}`}
              onClick={() => onRemove(file)}
            >
              <X className='size-4' />
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
