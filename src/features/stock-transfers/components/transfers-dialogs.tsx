import { useStockTransfer } from '@/api/hooks/use-stock-transfers'
import type { StockTransferDetail } from '@/api/contract'
import { ReceiveTransferDialog } from './receive-transfer-dialog'
import { TransferDetailDialog } from './transfer-detail-dialog'
import {
  ApproveTransferDialog,
  CancelTransferDialog,
  RejectTransferDialog,
  SubmitTransferDialog,
} from './transfer-transition-dialogs'
import { useTransfersContext, type TransfersDialogType } from './transfers-provider'

type TransitionDialog = React.ComponentType<{
  open: boolean
  onOpenChange: (open: boolean) => void
  transfer: StockTransferDetail
}>

/** Mọi dialog nhận cùng props (phiếu hiện tại); mỗi loại một `open` riêng. */
const transitions: [TransfersDialogType, TransitionDialog][] = [
  ['view', TransferDetailDialog],
  ['submit', SubmitTransferDialog],
  ['approve', ApproveTransferDialog],
  ['reject', RejectTransferDialog],
  // Cả BE lẫn mock nhận theo số thực nhận từng dòng (nhận thiếu bắt buộc lý do).
  ['receive', ReceiveTransferDialog],
  ['cancel', CancelTransferDialog],
]

export function TransfersDialogs() {
  const { open, setOpen, currentRow: picked, setCurrentRow } = useTransfersContext()
  // F10: dòng bảng có thể là bản tóm tắt (chưa có dòng hàng) → dialog dùng chi tiết phiếu (tải nếu chưa có).
  const needDetail = !!picked && picked.lines.length === 0 && (picked.summaryItemCount ?? 0) > 0
  const { data: detail } = useStockTransfer(needDetail ? picked.id : undefined)
  const currentRow = needDetail ? (detail ?? null) : picked

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      {currentRow && (
        <>
          {transitions.map(([type, Dialog]) => (
            <Dialog
              key={`transfer-${type}-${currentRow.id}-${currentRow.status}`}
              open={open === type}
              onOpenChange={() => {
                setOpen(type)
                clearRowLater()
              }}
              transfer={currentRow}
            />
          ))}
        </>
      )}
    </>
  )
}
