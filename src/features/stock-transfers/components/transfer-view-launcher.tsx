import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useStockTransfer } from '@/api/hooks/use-stock-transfers'
import { isRealDomain } from '@/api/real-domains'
import { useTransfersContext } from './transfers-provider'

const route = getRouteApi('/_authenticated/stock-transfers/')

/**
 * `?view=<id>` (bấm mã chứng từ ở Nhật ký liên thông) → mở dialog chi tiết phiếu chuyển hàng đó,
 * rồi xoá `view` khỏi URL để đóng/F5 không mở lại.
 * `?ship=<id>` (vừa lưu phiếu ở trang lập phiếu) → hỏi "Gửi hàng luôn?" (BE: dialog gửi hàng; mock: gửi duyệt).
 */
export function TransferViewLauncher() {
  const { view, ship } = route.useSearch()
  const navigate = route.useNavigate()
  const { setOpen, setCurrentRow } = useTransfersContext()
  const id = view ?? ship
  const { data, isError } = useStockTransfer(id)

  useEffect(() => {
    if (!id || (!data && !isError)) return
    if (data) {
      setCurrentRow(data)
      setOpen(view ? 'view' : isRealDomain('stock-transfer') ? 'approve' : 'submit')
    } else toast.error('Không mở được phiếu chuyển hàng (không tồn tại hoặc thuộc chi nhánh bạn không được xem)')
    navigate({ search: (s) => ({ ...s, view: undefined, ship: undefined }), replace: true })
  }, [id, view, data, isError]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
