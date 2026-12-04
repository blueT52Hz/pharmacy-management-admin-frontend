import { useEffect, useState } from 'react'
import { FileImage, FileText, Plus, X } from 'lucide-react'
import { BYTES_PER_MIB } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { isHeicFile, isLeafletDocument } from './leaflet-file-validation'

type Props = {
  files: File[]
  maxImages: number
  /** File lỗi -> lý do (so sánh theo tham chiếu File). */
  errorOf: (file: File) => string | undefined
  onRemove: (file: File) => void
  onClear: () => void
  /** Ô "Thêm ảnh" cuối lưới: mở hộp chọn file. */
  onAdd: () => void
  disabled?: boolean
}

const toMb = (bytes: number) => `${(bytes / BYTES_PER_MIB).toFixed(1)} MiB`

/** Xem trước bằng object URL; HEIC và tài liệu trình duyệt không vẽ được nên hiện biểu tượng + tên file. */
function Thumb({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null)
  const document = isLeafletDocument(file)
  const iconOnly = document || isHeicFile(file)
  useEffect(() => {
    if (iconOnly) return
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file, iconOnly])
  const Icon = document ? FileText : FileImage
  return url ? (
    <img src={url} alt={file.name} className='size-full object-cover' />
  ) : (
    <div className='flex size-full flex-col items-center justify-center gap-1 px-2'>
      <Icon className='text-muted-foreground size-6' />
      <span className='text-muted-foreground w-full truncate text-center text-xs'>{file.name}</span>
    </div>
  )
}

/** Lưới file đã chọn: đánh số trang theo thứ tự gửi, viền đỏ + lý do với file không hợp lệ, ô thêm ảnh ở cuối. */
export function LeafletFileList({ files, maxImages, errorOf, onRemove, onClear, onAdd, disabled }: Props) {
  const total = files.reduce((sum, f) => sum + f.size, 0)
  const invalid = files.filter((f) => errorOf(f))
  const hasDocument = files.some(isLeafletDocument)
  return (
    <div className='space-y-2'>
      <div className='flex items-center justify-between gap-2'>
        <p className='text-sm'>
          <span className='font-medium'>{hasDocument ? `${files.length} file` : `${files.length}/${maxImages} ảnh`}</span>
          <span className='text-muted-foreground'> · {toMb(total)}</span>
        </p>
        <Button type='button' variant='ghost' size='sm' disabled={disabled} onClick={onClear}>
          Xoá tất cả
        </Button>
      </div>
      <ul className='grid max-h-[45svh] grid-cols-3 gap-3 overflow-y-auto p-0.5 sm:grid-cols-4'>
        {files.map((file, i) => {
          const reason = errorOf(file)
          return (
            <li
              key={`${file.name}-${file.size}-${i}`}
              title={`${file.name} - ${reason ?? toMb(file.size)}`}
              className={cn(
                'bg-muted relative aspect-square overflow-hidden rounded-lg border',
                reason && 'border-destructive border-2',
              )}
            >
              <Thumb file={file} />
              <span className='bg-background/90 absolute bottom-1.5 left-1.5 rounded px-1.5 py-0.5 text-xs font-medium tabular-nums'>
                {i + 1}
              </span>
              <Button
                type='button'
                variant='secondary'
                size='icon'
                className='bg-background/90 hover:bg-background absolute top-1.5 right-1.5 size-6 rounded-full shadow-sm'
                disabled={disabled}
                aria-label={`Bỏ ${file.name}`}
                onClick={() => onRemove(file)}
              >
                <X className='size-3.5' />
              </Button>
            </li>
          )
        })}
        {!hasDocument && files.length < maxImages && (
          <li className='aspect-square'>
            <button
              type='button'
              disabled={disabled}
              onClick={onAdd}
              className='text-muted-foreground hover:border-primary hover:text-primary focus-visible:ring-ring flex size-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-xs transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50'
            >
              <Plus className='size-5' /> Thêm ảnh
            </button>
          </li>
        )}
      </ul>
      {invalid.length > 0 && (
        <ul className='text-destructive max-h-20 space-y-0.5 overflow-y-auto text-xs'>
          {invalid.map((file, i) => (
            <li key={`${file.name}-${i}`} className='break-all'>{file.name}: {errorOf(file)}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
