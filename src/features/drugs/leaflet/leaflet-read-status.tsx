import { Loader2, TriangleAlert } from 'lucide-react'

/** Trạng thái sau khi gửi ảnh: đang đọc (chờ OCR) hoặc đọc lỗi. */
export function LeafletReadStatus({ failed, error }: { failed: boolean; error?: string | null }) {
  return (
    <div className='flex flex-col items-center gap-3 rounded-xl border px-6 py-10 text-center' role='status'>
      {failed ? (
        <span className='bg-destructive/10 text-destructive flex size-14 items-center justify-center rounded-full'>
          <TriangleAlert className='size-7' />
        </span>
      ) : (
        <span className='bg-primary/10 text-primary flex size-14 items-center justify-center rounded-full'>
          <Loader2 className='size-7 animate-spin' />
        </span>
      )}
      <div className='space-y-1'>
        <p className='text-sm font-semibold'>{failed ? 'Không đọc được ảnh' : 'Đang đọc ảnh...'}</p>
        <p className='text-muted-foreground text-xs'>
          {failed
            ? (error ?? 'Bấm "Thử lại" để đọc lại các ảnh đã gửi.')
            : 'Có thể mất một lúc. Bạn có thể đóng và mở lại sau ở nút "Bản nháp từ ảnh".'}
        </p>
      </div>
    </div>
  )
}
