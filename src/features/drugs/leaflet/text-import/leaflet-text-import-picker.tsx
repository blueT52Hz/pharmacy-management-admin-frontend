import { useRef, useState } from 'react'
import { FileArchive, FileSpreadsheet, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { BYTES_PER_MIB } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = { file: File | null; onFile: (file: File | null) => void; disabled: boolean }

const ACCEPT = '.csv,.zip,text/csv,application/zip'
const isCsv = (name: string) => /\.csv$/i.test(name)
const isZipName = (name: string) => /\.zip$/i.test(name)

/** Khu chọn 1 file CSV/ZIP (bấm hoặc kéo thả); đã chọn thì hiện chip file có nút bỏ chọn. */
export function LeafletTextImportPicker({ file, onFile, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const take = (list: FileList | null) => {
    if (!list || list.length === 0) return
    const picked = Array.from(list)
    if (picked.length > 1) {
      toast.error('Chỉ chọn 1 file mỗi lần', { description: 'Hãy chọn đúng 1 file .csv hoặc .zip.' })
      return
    }
    const f = picked[0]
    if (!isCsv(f.name) && !isZipName(f.name)) {
      toast.error('File không hợp lệ', { description: `${f.name}: chỉ nhận file .csv hoặc .zip.` })
      return
    }
    onFile(f)
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <input
        ref={inputRef}
        type='file'
        accept={ACCEPT}
        className='hidden'
        aria-label='Chọn file CSV hoặc ZIP'
        onChange={(e) => {
          take(e.target.files)
          // Đặt lại để chọn lại đúng file vừa bỏ vẫn kích hoạt onChange.
          e.target.value = ''
        }}
      />
      {file ? (
        <div className='flex items-center gap-3 rounded-lg border px-3 py-2 text-sm'>
          {isCsv(file.name)
            ? <FileSpreadsheet className='size-5 shrink-0 text-emerald-600 dark:text-emerald-400' aria-hidden />
            : <FileArchive className='size-5 shrink-0 text-amber-500 dark:text-amber-400' aria-hidden />}
          <span className='min-w-0 flex-1 truncate font-medium' title={file.name}>{file.name}</span>
          <span className='text-muted-foreground shrink-0 text-xs'>{(file.size / BYTES_PER_MIB).toFixed(2)} MiB</span>
          <Button
            type='button' variant='ghost' size='icon' className='size-6' disabled={disabled}
            aria-label={`Bỏ chọn ${file.name}`} onClick={() => onFile(null)}
          >
            <X className='size-4' />
          </Button>
        </div>
      ) : (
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
            'hover:border-primary/60 hover:bg-primary/5 flex min-h-40 w-full flex-1 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center text-sm transition-colors disabled:opacity-50',
            dragging && 'border-primary bg-primary/10',
          )}
        >
          <Upload className='text-primary size-6' />
          <span className='font-medium'>Kéo thả hoặc bấm để chọn file CSV hoặc ZIP</span>
          <span className='text-muted-foreground text-xs'>Chọn 1 file .csv hoặc .zip chứa các file .txt</span>
        </button>
      )}
    </div>
  )
}
