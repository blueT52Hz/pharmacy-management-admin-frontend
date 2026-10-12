import { useEffect, useRef } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useCan } from '@/hooks/use-can'
import { useGoodsReceiptsContext } from './goods-receipts-provider'

const route = getRouteApi('/_authenticated/goods-receipts/')

/**
 * Đọc ?newFor=<drugId> một lần: xoá khỏi URL (reload/back không mở lại form),
 * rồi mở form tạo phiếu. setOpen là toggle → chặn chạy 2 lần (StrictMode) bằng ref.
 */
export function GoodsReceiptNewForLauncher() {
  const { newFor } = route.useSearch()
  const navigate = route.useNavigate()
  const { setOpen, setNewForDrugId } = useGoodsReceiptsContext()
  const canWrite = useCan('goods_receipt:write')
  const handled = useRef<string | null>(null)

  useEffect(() => {
    if (!newFor || handled.current === newFor) return
    handled.current = newFor
    navigate({ search: {}, replace: true })
    if (!canWrite) {
      toast.error('Bạn không có quyền lập phiếu nhập')
      return
    }
    setNewForDrugId(newFor)
    setOpen('create')
  }, [newFor, navigate, canWrite, setNewForDrugId, setOpen])

  return null
}
