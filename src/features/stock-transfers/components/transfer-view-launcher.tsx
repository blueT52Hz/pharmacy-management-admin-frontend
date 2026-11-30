import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useStockTransfer } from '@/api/hooks/use-stock-transfers'
import { useTransfersContext } from './transfers-provider'

const route = getRouteApi('/_authenticated/stock-transfers/')

/**
 * `?view=<id>` (bấm mã chứng từ ở Nhật ký liên thông) → mở dialog chi tiết phiếu chuyển hàng đó,
 * rồi xoá `view` khỏi URL để đóng/F5 không mở lại.
 */
export function TransferViewLauncher() {
  const { view } = route.useSearch()
  const navigate = route.useNavigate()
  const { setOpen, setCurrentRow } = useTransfersContext()
  const { data, isError } = useStockTransfer(view)

  useEffect(() => {
    if (!view || (!data && !isError)) return
    if (data) {
      setCurrentRow(data)
      setOpen('view')
    } else toast.error('Không mở được phiếu chuyển hàng (không tồn tại hoặc thuộc chi nhánh bạn không được xem)')
    navigate({ search: (s) => ({ ...s, view: undefined }), replace: true })
  }, [view, data, isError]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
