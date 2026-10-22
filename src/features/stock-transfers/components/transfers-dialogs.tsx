import type { StockTransferDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { can, canAccessBranch } from '@/lib/authz'
import { canSubmit } from '@/lib/transfer-permissions'
import { useSession } from '@/hooks/use-can'
import { ReceiveTransferDialog } from './receive-transfer-dialog'
import { ReceiveTransferFullDialog } from './receive-transfer-full-dialog'
import { TransferDetailDialog } from './transfer-detail-dialog'
import { TransferFormSheet } from './transfer-form-sheet'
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
  // BE chỉ nhận đủ → dialog chỉ đọc; mock giữ dialog nhận thiếu.
  ['receive', isRealDomain('stock-transfer') ? ReceiveTransferFullDialog : ReceiveTransferDialog],
  ['cancel', CancelTransferDialog],
]

export function TransfersDialogs() {
  const session = useSession()
  const { open, setOpen, currentRow, setCurrentRow } = useTransfersContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  // Lưu nháp xong thì hỏi "Gửi duyệt luôn?" — chỉ khi người dùng có quyền gửi duyệt
  // (vai trò có transfer:create nhưng thiếu quyền với chi nhánh gửi).
  const afterSave = (saved: StockTransferDetail) => {
    // Chế độ BE: phiếu tạo xong ở "Chờ gửi hàng" → hỏi "Gửi hàng luôn?" (dialog 'approve' = ship).
    if (isRealDomain('stock-transfer')) {
      if (session && can(session, 'transfer:ship') && canAccessBranch(session, saved.fromBranchId)) {
        setCurrentRow(saved)
        setOpen('approve')
      } else {
        setOpen(null)
      }
      return
    }
    if (session && canSubmit(session, saved)) {
      setCurrentRow(saved)
      setOpen('submit')
    } else {
      setOpen(null)
    }
  }

  return (
    <>
      <TransferFormSheet
        key='transfer-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
        onSaved={afterSave}
      />

      {currentRow && (
        // key chứa id các dòng: mỗi lần lưu dòng được tạo lại với id mới nên
        // sheet dựng lại state từ dữ liệu mới thay vì giữ bản cũ.
        <TransferFormSheet
          key={`transfer-update-${currentRow.id}-${currentRow.lines.map((l) => l.id).join('|')}`}
          open={open === 'update'}
          onOpenChange={() => {
            setOpen('update')
            clearRowLater()
          }}
          currentRow={currentRow}
          onSaved={afterSave}
        />
      )}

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
