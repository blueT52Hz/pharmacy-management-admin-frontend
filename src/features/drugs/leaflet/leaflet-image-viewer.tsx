import { useState } from 'react'
import { ChevronLeft, ChevronRight, ImageOff, ZoomIn, ZoomOut } from 'lucide-react'
import { useLeafletFile } from '@/api/hooks/use-drug-leaflet-file'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * Nguồn ảnh tờ HDSD: file gốc cần đăng nhập (đường API, tải kèm token) hoặc danh sách URL dùng thẳng làm `src`
 * (ảnh đã lưu của thuốc nhập tay trước đây - adapter đã qua `toImageSrc`).
 */
export type LeafletImageSource = { paths: string[] } | { urls: string[] }

const ZOOM_STEPS = [1, 1.5, 2, 3]

const countOf = (source: LeafletImageSource) => ('urls' in source ? source.urls.length : source.paths.length)

function ImageState({ failed, className }: { failed: boolean; className?: string }) {
  if (!failed) return <Skeleton className={cn('size-full min-h-16', className)} />
  return (
    <div className={cn('text-muted-foreground flex size-full min-h-16 flex-col items-center justify-center gap-1 text-xs', className)}>
      <ImageOff className='size-4' /> Không tải được ảnh
    </div>
  )
}

type ImageProps = { index: number; className?: string; style?: React.CSSProperties }

function AuthedImage({ path, index, className, style }: ImageProps & { path: string }) {
  const { url, isError } = useLeafletFile(path)
  if (!url) return <ImageState failed={isError} className={className} />
  return <img src={url} alt={`Ảnh tờ HDSD ${index + 1}`} className={className} style={style} />
}

/** Một ảnh theo nguồn. Ảnh cần đăng nhập dùng chung cache theo đường API nên ảnh nhỏ và ảnh lớn chỉ tải một lần. */
function LeafletImage({ source, index, className, style }: ImageProps & { source: LeafletImageSource }) {
  if ('urls' in source) {
    return <img src={source.urls[index]} alt={`Ảnh tờ HDSD ${index + 1}`} className={className} style={style} />
  }
  return <AuthedImage path={source.paths[index]} index={index} className={className} style={style} />
}

/**
 * Xem ảnh tờ HDSD: `panel` = ảnh đang chọn cỡ lớn + dải ảnh nhỏ (đặt cạnh ô sửa / form để đối chiếu); `thumbnails` =
 * chỉ lưới ảnh nhỏ (panel chi tiết). Bấm ảnh để mở dialog, phóng to / thu nhỏ và chuyển ảnh.
 */
export function LeafletImageViewer({ source, variant = 'panel', className }: {
  source: LeafletImageSource
  variant?: 'panel' | 'thumbnails'
  className?: string
}) {
  const count = countOf(source)
  const [selected, setSelected] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [zoom, setZoom] = useState(0)
  if (count === 0) return null
  const current = Math.min(selected, count - 1)
  const go = (step: number) => setSelected((current + step + count) % count)
  const scale = ZOOM_STEPS[zoom]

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

      <Dialog
        open={zoomed}
        onOpenChange={(open) => {
          setZoomed(open)
          if (!open) setZoom(0)
        }}
      >
        <DialogContent className='flex max-h-[96svh] flex-col sm:max-w-[min(1100px,96vw)]'>
          <DialogHeader>
            <DialogTitle>Ảnh tờ HDSD {current + 1}/{count}</DialogTitle>
            <DialogDescription className='sr-only'>Ảnh tờ hướng dẫn sử dụng phóng to</DialogDescription>
          </DialogHeader>
          <div className='min-h-0 flex-1 overflow-auto'>
            <LeafletImage
              source={source}
              index={current}
              className={cn('mx-auto', scale === 1 ? 'max-h-[75svh] object-contain' : 'max-w-none')}
              style={scale === 1 ? undefined : { width: `${scale * 100}%` }}
            />
          </div>
          <div className='flex flex-wrap justify-center gap-2'>
            <Button type='button' variant='outline' size='sm' disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
              <ZoomOut className='size-4' /> Thu nhỏ
            </Button>
            <Button type='button' variant='outline' size='sm' disabled={zoom === ZOOM_STEPS.length - 1} onClick={() => setZoom(zoom + 1)}>
              <ZoomIn className='size-4' /> Phóng to
            </Button>
            {count > 1 && (
              <>
                <Button type='button' variant='outline' size='sm' onClick={() => go(-1)}>
                  <ChevronLeft className='size-4' /> Ảnh trước
                </Button>
                <Button type='button' variant='outline' size='sm' onClick={() => go(1)}>
                  Ảnh sau <ChevronRight className='size-4' />
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
