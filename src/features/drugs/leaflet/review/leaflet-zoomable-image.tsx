import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ImageOff, Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { useLeafletFile } from '@/api/hooks/use-drug-leaflet-file'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const MIN_SCALE = 1
const MAX_SCALE = 8
const BUTTON_STEP = 1.4
const WHEEL_SPEED = 0.0015
/** Firefox có thể báo bước cuộn theo dòng thay vì pixel. */
const LINE_HEIGHT = 16

type View = { scale: number; x: number; y: number }
type Size = { width: number; height: number }

const FIT: View = { scale: 1, x: 0, y: 0 }

/** Giữ vùng ảnh luôn phủ khung, không kéo mất ảnh ra ngoài. */
function clampView({ scale, x, y }: View, { width, height }: Size): View {
  return {
    scale,
    x: Math.min(0, Math.max(width * (1 - scale), x)),
    y: Math.min(0, Math.max(height * (1 - scale), y)),
  }
}

/** Phóng / thu sao cho điểm (px, py) trong khung đứng yên. */
function zoomAt(view: View, factor: number, px: number, py: number, size: Size): View {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor))
  const ratio = scale / view.scale
  return clampView({ scale, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio }, size)
}

/** Ảnh tờ HDSD xem ngay trong khung: cuộn chuột để phóng / thu tại con trỏ, giữ chuột kéo để di chuyển. */
export function LeafletZoomableImage({ path, alt }: { path: string; alt: string }) {
  const { url, isError } = useLeafletFile(path)
  const frame = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [view, setView] = useState(FIT)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const element = frame.current
    if (!element) return
    const onWheel = (e: WheelEvent) => {
      // Gắn tay với `passive: false`: sự kiện wheel của React không chặn được trang cuộn theo.
      e.preventDefault()
      const box = element.getBoundingClientRect()
      const delta = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * LINE_HEIGHT : e.deltaY
      setView((v) => zoomAt(v, Math.exp(-delta * WHEEL_SPEED), e.clientX - box.left, e.clientY - box.top, box))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  const zoomCenter = (factor: number) => {
    const box = frame.current?.getBoundingClientRect()
    if (box) setView((v) => zoomAt(v, factor, box.width / 2, box.height / 2, box))
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    last.current = { x: e.clientX, y: e.clientY }
    setDragging(true)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const from = last.current
    if (!from) return
    const size = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - from.x
    const dy = e.clientY - from.y
    last.current = { x: e.clientX, y: e.clientY }
    setView((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }, size))
  }
  const endDrag = () => {
    last.current = null
    setDragging(false)
  }

  return (
    <div className='bg-muted/40 relative h-full min-h-0 overflow-hidden rounded-md border'>
      <div
        ref={frame}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onLostPointerCapture={endDrag}
        onDoubleClick={() => setView(FIT)}
        className={cn('absolute inset-0 touch-none select-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
      >
        {url ? (
          <img
            src={url}
            alt={alt}
            draggable={false}
            className='pointer-events-none size-full origin-top-left object-contain'
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          />
        ) : isError ? (
          <div role='alert' className='text-muted-foreground flex size-full flex-col items-center justify-center gap-1 text-xs'>
            <ImageOff className='size-4' /> Không tải được ảnh
          </div>
        ) : (
          <Skeleton className='size-full' />
        )}
      </div>
      <div className='bg-background/90 absolute right-2 bottom-2 flex items-center gap-1 rounded-md border p-1 shadow-sm'>
        <Button type='button' variant='ghost' size='icon' className='size-7' aria-label='Thu nhỏ' disabled={view.scale <= MIN_SCALE} onClick={() => zoomCenter(1 / BUTTON_STEP)}>
          <ZoomOut className='size-4' />
        </Button>
        <span className='w-11 text-center text-xs tabular-nums'>{Math.round(view.scale * 100)}%</span>
        <Button type='button' variant='ghost' size='icon' className='size-7' aria-label='Phóng to' disabled={view.scale >= MAX_SCALE} onClick={() => zoomCenter(BUTTON_STEP)}>
          <ZoomIn className='size-4' />
        </Button>
        <Button type='button' variant='ghost' size='icon' className='size-7' aria-label='Vừa khung' onClick={() => setView(FIT)}>
          <Maximize className='size-4' />
        </Button>
      </div>
    </div>
  )
}
