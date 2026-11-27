import { useState } from 'react'
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react'
import { useDrugLeafletImage } from '@/api/hooks/use-drug-leaflet-drafts'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * Nguồn ảnh tờ HDSD: bản nháp (ảnh tải qua BE kèm token, theo chỉ số 0..count-1) hoặc danh sách URL dùng thẳng làm
 * `src` (ảnh đã lưu của thuốc nhập tay - adapter đã qua `toImageSrc`).
 */
export type LeafletImageSource = { draftId: string; count: number } | { urls: string[] }

const countOf = (source: LeafletImageSource) => ('urls' in source ? source.urls.length : source.count)

function ImageState({ failed, className }: { failed: boolean; className?: string }) {
  if (!failed) return <Skeleton className={cn('size-full min-h-16', className)} />
  return (
    <div className={cn('text-muted-foreground flex size-full min-h-16 flex-col items-center justify-center gap-1 text-xs', className)}>
      <ImageOff className='size-4' /> Không tải được ảnh
    </div>
  )
}

function DraftImage({ draftId, index, className }: { draftId: string; index: number; className?: string }) {
  const { url, isError } = useDrugLeafletImage(draftId, index)
  if (!url) return <ImageState failed={isError} className={className} />
  return <img src={url} alt={`Ảnh tờ HDSD ${index + 1}`} className={className} />
}

/** Một ảnh theo nguồn. Ảnh bản nháp dùng chung cache theo (bản nháp, chỉ số) nên ảnh nhỏ và ảnh lớn chỉ tải một lần. */
function LeafletImage({ source, index, className }: { source: LeafletImageSource; index: number; className?: string }) {
  if ('urls' in source) return <img src={source.urls[index]} alt={`Ảnh tờ HDSD ${index + 1}`} className={className} />
  return <DraftImage draftId={source.draftId} index={index} className={className} />
}

/**
 * Xem ảnh tờ HDSD: `panel` = ảnh đang chọn cỡ lớn + dải ảnh nhỏ (đặt cạnh form để đối chiếu); `thumbnails` = chỉ lưới
 * ảnh nhỏ (panel chi tiết). Bấm ảnh để phóng to trong dialog, chuyển ảnh bằng nút trước/sau.
 */
export function LeafletImageViewer({ source, variant = 'panel', className }: {
  source: LeafletImageSource
  variant?: 'panel' | 'thumbnails'
  className?: string
}) {
  const count = countOf(source)
  const [selected, setSelected] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  if (count === 0) return null
  const current = Math.min(selected, count - 1)
  const go = (step: number) => setSelected((current + step + count) % count)

  return (
    <div className={cn('space-y-2', className)}>
      {variant === 'panel' && (
        <button
          type='button'
          className='bg-muted/40 block w-full overflow-hidden rounded-md border'
          onClick={() => setZoomed(true)}
          aria-label='Phóng to ảnh'
        >
          <LeafletImage source={source} index={current} className='max-h-[60svh] w-full object-contain' />
        </button>
      )}
      <div className='grid grid-cols-4 gap-2'>
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type='button'
            onClick={() => {
              setSelected(i)
              if (variant === 'thumbnails') setZoomed(true)
            }}
            aria-label={`Ảnh ${i + 1}`}
            aria-current={variant === 'panel' && i === current}
            className={cn(
              'aspect-square overflow-hidden rounded-md border',
              variant === 'panel' && i === current && 'ring-primary ring-2'
            )}
          >
            <LeafletImage source={source} index={i} className='size-full object-cover' />
          </button>
        ))}
      </div>

      <Dialog open={zoomed} onOpenChange={setZoomed}>
        <DialogContent className='flex max-h-[96svh] flex-col sm:max-w-[min(1100px,96vw)]'>
          <DialogHeader>
            <DialogTitle>Ảnh tờ HDSD {current + 1}/{count}</DialogTitle>
            <DialogDescription className='sr-only'>Ảnh tờ hướng dẫn sử dụng phóng to</DialogDescription>
          </DialogHeader>
          <div className='min-h-0 flex-1 overflow-auto'>
            <LeafletImage source={source} index={current} className='mx-auto max-h-[80svh] object-contain' />
          </div>
          {count > 1 && (
            <div className='flex justify-center gap-2'>
              <Button type='button' variant='outline' size='sm' onClick={() => go(-1)}>
                <ChevronLeft className='size-4' /> Ảnh trước
              </Button>
              <Button type='button' variant='outline' size='sm' onClick={() => go(1)}>
                Ảnh sau <ChevronRight className='size-4' />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
