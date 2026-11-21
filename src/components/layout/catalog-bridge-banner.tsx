import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Loader2, RotateCw } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { Button } from '@/components/ui/button'

type Status = 'idle' | 'loading' | 'ready' | 'failed'

/**
 * F6: cầu nối danh mục BE chạy nền sau đăng nhập. Nạp lỗi → thanh báo + "Thử lại" (các màn còn mock trả 503, không
 * dùng dữ liệu seed). Nạp xong (kể cả phần bán 30 ngày chạy nền) → tải lại các truy vấn đang mở để màn thấy dữ liệu mới.
 */
export function CatalogBridgeBanner() {
  const qc = useQueryClient()
  const [status, setStatus] = useState<Status>('idle')
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    if (!isRealDomain('product')) return
    let off: (() => void) | undefined
    let alive = true
    void import('@/mocks/bridge/catalog-bridge').then((m) => {
      if (!alive) return
      let prev = m.catalogBridgeStatus()
      setStatus(prev)
      off = m.onCatalogBridgeChange((next) => {
        setStatus(next)
        // Request lúc đang nạp đã tự chờ ở cổng MSW → lần đầu sẵn sàng không cần tải lại. Chỉ tải lại khi:
        // Thử lại thành công (các truy vấn đã lỗi 503), hoặc phần bán 30 ngày nạp nền xong (cột "Dự kiến hết hàng").
        if (next === 'ready' && prev === 'failed') void qc.invalidateQueries()
        else if (next === 'ready' && prev === 'ready')
          void qc.invalidateQueries({ queryKey: ['drugs'] })
        prev = next
      })
    })
    return () => {
      alive = false
      off?.()
    }
  }, [qc])

  if (status !== 'failed') return null
  const retry = async () => {
    setRetrying(true)
    try {
      await (await import('@/mocks/bridge/catalog-bridge')).retryCatalogBridge()
    } finally {
      setRetrying(false)
    }
  }
  return (
    <div
      role='alert'
      className='flex flex-wrap items-center gap-2 bg-destructive/10 px-4 py-2 text-sm text-destructive'
    >
      <AlertTriangle className='size-4 shrink-0' />
      <span className='me-auto'>
        Không tải được dữ liệu danh mục / tồn kho từ máy chủ. Một số màn (bán
        hàng, hàng hoá, phiếu kho) chưa dùng được.
      </span>
      <Button size='sm' variant='outline' onClick={retry} disabled={retrying}>
        {retrying ? (
          <Loader2 className='size-4 animate-spin' />
        ) : (
          <RotateCw className='size-4' />
        )}{' '}
        Thử lại
      </Button>
    </div>
  )
}
