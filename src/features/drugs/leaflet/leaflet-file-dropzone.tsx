import { useRef, useState, type ReactNode } from 'react'
import { Upload } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = {
  /** Đã có file: thu gọn thành dải thấp (vẫn kéo thả/bấm để thêm). */
  compact?: boolean
  accept: string
  multiple?: boolean
  disabled?: boolean
  title: ReactNode
  hint?: ReactNode
  ariaLabel?: string
  onFiles: (files: FileList | null) => void
}

/** Ô kéo thả/bấm chọn file dùng chung cho các dialog nhập HDSD (giữ hai dialog đồng bộ). */
export function LeafletFileDropzone({ compact = false, accept, multiple, disabled, title, hint, ariaLabel, onFiles }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <>
      <input
        ref={inputRef}
        type='file'
        multiple={multiple}
        accept={accept}
        className='hidden'
        aria-label={ariaLabel}
        onChange={(e) => {
          onFiles(e.target.files)
          // Đặt lại để chọn lại đúng file vừa chọn/bỏ vẫn kích hoạt onChange.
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
          if (!disabled) onFiles(e.dataTransfer.files)
        }}
        className={cn(
          'hover:border-primary/60 hover:bg-primary/5 flex w-full items-center justify-center rounded-xl border-2 border-dashed text-center text-sm transition-colors disabled:opacity-50',
          compact ? 'shrink-0 flex-row gap-2 px-4 py-3' : 'min-h-40 flex-1 flex-col gap-1 px-4 py-6',
          dragging && 'border-primary bg-primary/10',
        )}
      >
        <Upload className='text-primary size-6 shrink-0' />
        <span className='font-medium'>{title}</span>
        {!compact && hint && <span className='text-muted-foreground text-xs'>{hint}</span>}
      </button>
    </>
  )
}
