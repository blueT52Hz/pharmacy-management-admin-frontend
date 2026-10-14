import { toast } from 'sonner'
import type { GoodsReceiptWithLines } from '@/api/contract'
import {
  useCancelGoodsReceipt,
  useConfirmGoodsReceipt,
} from '@/api/hooks/use-goods-receipts'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { GoodsReceiptFormDrawer } from './goods-receipt-form-drawer'
import { useGoodsReceiptsContext } from './goods-receipts-provider'

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  receipt: GoodsReceiptWithLines
}

/** Xác nhận: cộng hàng vào kho, không hoàn lại được — nói thẳng trước khi bấm. */
function ConfirmReceiptDialog({ open, onOpenChange, receipt }: DialogProps) {
  const confirm = useConfirmGoodsReceipt()

  const handleConfirm = async () => {
    try {
      await confirm.mutateAsync(receipt.id)
      toast.success(`Đã nhập kho phiếu ${receipt.code}`)
      onOpenChange(false)
    } catch (error) {
      // EXPIRED_LOT, LOT_DATE_CONFLICT, INVALID_DATES, INVALID_STATUS...:
      // message của server chỉ rõ dòng/lô cụ thể nên hiện nguyên văn.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={confirm.isPending}
      className='max-w-md'
      title={`Xác nhận nhập kho phiếu ${receipt.code}?`}
      desc={
        <>
          Xác nhận phiếu sẽ cộng hàng vào tồn kho và{' '}
          <strong>không thể sửa hay huỷ phiếu nữa</strong>. Kiểm tra lại số lô
          và hạn dùng trước khi tiếp tục.
          {receipt.payNow > 0 && (
            <span className='mt-2 block'>
              Sẽ ghi nhận trả nhà cung cấp{' '}
              <strong>{formatMoney(Math.min(receipt.payNow, receipt.totalAmount))}</strong>
              {receipt.payNow < receipt.totalAmount && <> · còn nợ {formatMoney(receipt.totalAmount - receipt.payNow)}</>}.
            </span>
          )}
        </>
      }
      confirmText='Xác nhận nhập kho'
    />
  )
}

function CancelReceiptDialog({ open, onOpenChange, receipt }: DialogProps) {
  const cancel = useCancelGoodsReceipt()

  const handleConfirm = async () => {
    try {
      await cancel.mutateAsync(receipt.id)
      toast.success(`Đã huỷ phiếu ${receipt.code}`)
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
      isLoading={cancel.isPending}
      className='max-w-md'
      title={`Huỷ phiếu ${receipt.code}?`}
      desc='Phiếu nháp sẽ chuyển sang trạng thái đã huỷ. Tồn kho không bị ảnh hưởng vì phiếu chưa được xác nhận.'
      confirmText='Huỷ phiếu'
    />
  )
}

export function GoodsReceiptsDialogs() {
  const { open, setOpen, currentRow, setCurrentRow, newForDrugId, setNewForDrugId } =
    useGoodsReceiptsContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  // Lưu nháp xong thì hỏi "Xác nhận phiếu luôn?" — dùng chính dialog xác nhận.
  const afterSave = (saved: GoodsReceiptWithLines) => {
    setCurrentRow(saved)
    setOpen('confirm')
  }

  return (
    <>
      <GoodsReceiptFormDrawer
        // Đổi key khi đổi hàng điền sẵn → dựng lại drawer với dòng mới.
        key={`receipt-create-${newForDrugId ?? ''}`}
        open={open === 'create'}
        onOpenChange={() => {
          setOpen('create')
          setNewForDrugId(null)
        }}
        initialDrugId={newForDrugId ?? undefined}
        onSaved={afterSave}
      />

      {currentRow && (
        <>
          {/* key chứa id các dòng: mỗi lần lưu, dòng được tạo lại với id mới nên
              drawer dựng lại state từ dữ liệu mới thay vì giữ bản cũ. */}
          <GoodsReceiptFormDrawer
            key={`receipt-update-${currentRow.id}-${currentRow.lines.map((l) => l.id).join('|')}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
            onSaved={afterSave}
          />

          <GoodsReceiptFormDrawer
            key={`receipt-view-${currentRow.id}-${currentRow.status}`}
            open={open === 'view'}
            onOpenChange={() => {
              setOpen('view')
              clearRowLater()
            }}
            currentRow={currentRow}
            readOnly
            onSaved={afterSave}
          />

          <ConfirmReceiptDialog
            key={`receipt-confirm-${currentRow.id}`}
            open={open === 'confirm'}
            onOpenChange={() => {
              setOpen('confirm')
              clearRowLater()
            }}
            receipt={currentRow}
          />

          <CancelReceiptDialog
            key={`receipt-cancel-${currentRow.id}`}
            open={open === 'cancel'}
            onOpenChange={() => {
              setOpen('cancel')
              clearRowLater()
            }}
            receipt={currentRow}
          />
        </>
      )}
    </>
  )
}
