import { ImageUp } from 'lucide-react'
import type { LeafletUploadLimits } from '@/api/contract'
import { cn } from '@/lib/utils'

/**
 * Vùng chọn ảnh khi chưa có file nào: bấm để mở hộp chọn file. Kéo-thả do khung ngoài (dialog) nhận, `dragging` chỉ để
 * đổi màu.
 */
export function LeafletDropzone({ dragging, onPick, limits }: { dragging: boolean; onPick: () => void; limits: LeafletUploadLimits }) {
  const rules = [
    `Ảnh JPEG, PNG, WebP, HEIC: tối đa ${limits.maxImages} ảnh, ${limits.maxImageMb} MiB mỗi ảnh`,
    `Hoặc 1 file PDF (tối đa ${limits.maxPdfPages} trang) hay DOCX, ${limits.maxDocumentMb} MiB`,
  ]
  return (
    <button
      type='button'
      onClick={onPick}
      className={cn(
        'hover:border-primary/60 hover:bg-primary/5 focus-visible:ring-ring flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors outline-none focus-visible:ring-2',
        dragging && 'border-primary bg-primary/10',
      )}
    >
      <span className='bg-primary/10 text-primary flex size-14 items-center justify-center rounded-full'>
        <ImageUp className='size-7' />
      </span>
      <span className='space-y-1'>
        <span className='block text-sm font-semibold'>
          {dragging ? 'Thả file vào đây' : 'Kéo thả ảnh hoặc tài liệu vào đây, hoặc bấm để chọn'}
        </span>
        <span className='text-muted-foreground block text-xs'>Ảnh cần rõ chữ, đủ các mặt của tờ hướng dẫn sử dụng</span>
      </span>
      <span className='flex flex-wrap justify-center gap-1.5'>
        {rules.map((rule) => (
          <span key={rule} className='bg-muted text-muted-foreground rounded-full px-2.5 py-1 text-xs'>{rule}</span>
        ))}
      </span>
    </button>
  )
}
