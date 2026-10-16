import { useEffect } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useSalesOrder } from '@/api/hooks/use-sales-orders'
import { useSalesOrdersContext } from './sales-orders-provider'

const route = getRouteApi('/_authenticated/sales-orders/')

/**
 * `?view=<id>` (bấm mã hoá đơn ở tab Lịch sử bán hàng của KH) → mở dialog chi tiết hoá đơn đó,
 * rồi xoá `view` khỏi URL để đóng/F5 không mở lại.
 */
export function SalesOrderViewLauncher() {
  const { view } = route.useSearch()
  const navigate = route.useNavigate()
  const { setOpen, setCurrentRow } = useSalesOrdersContext()
  const { data, isError } = useSalesOrder(view)

  useEffect(() => {
    if (!view || (!data && !isError)) return
    if (data) {
      setCurrentRow(data)
      setOpen('view')
    } else toast.error('Không mở được hoá đơn (không tồn tại hoặc thuộc chi nhánh bạn không được xem)')
    navigate({ search: (s) => ({ ...s, view: undefined }), replace: true })
  }, [view, data, isError]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
