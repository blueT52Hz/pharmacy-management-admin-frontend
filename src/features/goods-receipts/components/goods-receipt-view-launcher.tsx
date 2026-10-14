import { useEffect, useRef } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useGoodsReceipt } from '@/api/hooks/use-goods-receipts'
import { useGoodsReceiptsContext } from './goods-receipts-provider'

const route = getRouteApi('/_authenticated/goods-receipts/')

/**
 * Đọc ?view=<receiptId>: tải phiếu, xoá khỏi URL (reload/back không mở lại), mở drawer xem.
 * setOpen là toggle → chặn chạy 2 lần (StrictMode) bằng ref — như GoodsReceiptNewForLauncher.
 */
export function GoodsReceiptViewLauncher() {
  const { view } = route.useSearch()
  const navigate = route.useNavigate()
  const { setOpen, setCurrentRow } = useGoodsReceiptsContext()
  const { data, isError } = useGoodsReceipt(view)
  const handled = useRef<string | null>(null)

  useEffect(() => {
    if (!view || handled.current === view) return
    // Chỉ bỏ `view`, giữ các tham số khác (vd. newFor).
    const clearView = () => navigate({ search: (prev) => ({ ...prev, view: undefined }), replace: true })
    if (isError) {
      handled.current = view
      clearView()
      toast.error('Không mở được phiếu nhập này')
      return
    }
    if (!data) return
    handled.current = view
    clearView()
    setCurrentRow(data)
    setOpen('view')
  }, [view, data, isError, navigate, setCurrentRow, setOpen])

  return null
}
