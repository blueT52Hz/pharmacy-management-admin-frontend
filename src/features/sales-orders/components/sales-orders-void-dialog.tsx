import { toast } from 'sonner'
import type { SalesOrderDetail } from '@/api/contract'
import {
  useCancelDraftSalesOrder,
  useCompleteSalesOrder,
  useVoidSalesOrder,
} from '@/api/hooks/use-sales-orders'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: SalesOrderDetail
}

export function SalesOrdersVoidDialog({ open, onOpenChange, order }: Props) {
  const voidOrder = useVoidSalesOrder()

  // BE: lý do bắt buộc; hoàn tiền + hàng về đúng lô đã bán.
  if (isRealDomain('sales-order')) {
    const confirmBe = async (reason: string) => {
      try {
        await voidOrder.mutateAsync({ id: order.id, reason })
        toast.success(`Đã huỷ hoá đơn ${order.code}, hàng đã trả về đúng lô`)
      } catch (error) {
        toast.error(getApiError(error)?.message ?? (error instanceof Error ? error.message : 'Đã có lỗi xảy ra!'))
        throw error // giữ dialog mở để thử lại
      }
    }
    return (
      <DocCancelReasonDialog
        open={open}
        onOpenChange={onOpenChange}
        isLoading={voidOrder.isPending}
        title={`Huỷ hoá đơn ${order.code}?`}
        description='Hoá đơn đã thu tiền: tiền được ghi hoàn lại cho khách và toàn bộ hàng trả về đúng lô đã xuất.'
        onConfirm={confirmBe}
      />
    )
  }

  const handleConfirm = async () => {
    try {
      await voidOrder.mutateAsync(order.id)
      toast.success(`Đã huỷ hoá đơn ${order.code}, hàng đã trả về đúng lô`)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={voidOrder.isPending}
      className='max-w-md'
      title={`Huỷ hoá đơn ${order.code}?`}
      desc={
        <>
          Hoá đơn sẽ bị huỷ và{' '}
          <strong>toàn bộ hàng được trả về đúng lô đã xuất</strong>. Tồn kho sẽ
          tăng trở lại.
        </>
      }
      confirmText='Huỷ hoá đơn'
    />
  )
}

/** Hoàn tất lại hoá đơn nháp (bị bỏ lại khi bước 2 của checkout lỗi). */
export function SalesOrdersCompleteDialog({ open, onOpenChange, order }: Props) {
  const complete = useCompleteSalesOrder()

  const handleConfirm = async () => {
    try {
      await complete.mutateAsync(order.id)
      toast.success(`Đã hoàn tất hoá đơn ${order.code}`)
      onOpenChange(false)
    } catch (error) {
      // INSUFFICIENT_STOCK...: message server nêu rõ thuốc nào, cần/còn bao nhiêu.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={complete.isPending}
      className='max-w-md'
      title={`Hoàn tất hoá đơn ${order.code}?`}
      desc='Hệ thống sẽ chọn lô theo hạn dùng gần nhất (FEFO) và trừ kho ngay bây giờ. Nếu tồn không còn đủ, hoá đơn vẫn ở trạng thái nháp.'
      confirmText='Hoàn tất'
    />
  )
}

/** BE: huỷ đơn PENDING kèm lý do bắt buộc (BE nhả hàng đang giữ; replay hoàn tồn mock do hook xử lý). */
export function SalesOrdersBeCancelDialog({ open, onOpenChange, order }: Props) {
  const cancel = useCancelDraftSalesOrder()

  const handleConfirm = async (reason: string) => {
    try {
      await cancel.mutateAsync({ id: order.id, reason })
      toast.success(`Đã huỷ đơn ${order.code}, hàng đang giữ đã được nhả`)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? (error instanceof Error ? error.message : 'Đã có lỗi xảy ra!'))
      throw error // giữ dialog mở để thử lại
    }
  }

  return (
    <DocCancelReasonDialog
      open={open}
      onOpenChange={onOpenChange}
      isLoading={cancel.isPending}
      title={`Huỷ đơn ${order.code}?`}
      description='Đơn chưa thu tiền; hàng đang giữ sẽ được nhả về kho.'
      onConfirm={handleConfirm}
    />
  )
}

/** Huỷ hoá đơn nháp bị bỏ lại. Nháp chưa trừ tồn nên tồn kho không đổi. */
export function SalesOrdersCancelDraftDialog({ open, onOpenChange, order }: Props) {
  const cancelDraft = useCancelDraftSalesOrder()

  const handleConfirm = async () => {
    try {
      await cancelDraft.mutateAsync(order.id)
      toast.success(`Đã huỷ nháp hoá đơn ${order.code}`)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={cancelDraft.isPending}
      className='max-w-md'
      title={`Huỷ nháp hoá đơn ${order.code}?`}
      desc='Hoá đơn nháp chưa trừ kho nên tồn kho không thay đổi. Hoá đơn sẽ chuyển sang trạng thái đã huỷ.'
      confirmText='Huỷ nháp'
    />
  )
}
