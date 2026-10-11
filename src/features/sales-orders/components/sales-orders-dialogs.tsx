import { ReceiptPrint } from '@/features/pos/components/receipt-print'
import { SalesOrderDetailDialog } from './sales-order-detail-dialog'
import { useSalesOrdersContext } from './sales-orders-provider'
import {
  SalesOrdersCancelDraftDialog,
  SalesOrdersCompleteDialog,
  SalesOrdersVoidDialog,
} from './sales-orders-void-dialog'

export function SalesOrdersDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useSalesOrdersContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  if (!currentRow) return null

  return (
    <>
      {/* key chứa status: sau khi hoàn tất/huỷ, dialog dựng lại từ dữ liệu mới. */}
      <SalesOrderDetailDialog
        key={`so-view-${currentRow.id}-${currentRow.status}`}
        open={open === 'view'}
        onOpenChange={() => {
          setOpen('view')
          clearRowLater()
        }}
        order={currentRow}
        // In lại: chuyển sang dialog in, giữ currentRow để không mất hoá đơn.
        onPrint={() => setOpen('print')}
      />

      <SalesOrdersVoidDialog
        key={`so-void-${currentRow.id}`}
        open={open === 'void'}
        onOpenChange={() => {
          setOpen('void')
          clearRowLater()
        }}
        order={currentRow}
      />

      <SalesOrdersCompleteDialog
        key={`so-complete-${currentRow.id}`}
        open={open === 'complete'}
        onOpenChange={() => {
          setOpen('complete')
          clearRowLater()
        }}
        order={currentRow}
      />

      <SalesOrdersCancelDraftDialog
        key={`so-cancel-draft-${currentRow.id}`}
        open={open === 'cancel-draft'}
        onOpenChange={() => {
          setOpen('cancel-draft')
          clearRowLater()
        }}
        order={currentRow}
      />

      <ReceiptPrint
        order={currentRow}
        open={open === 'print'}
        onOpenChange={() => {
          setOpen('print')
          clearRowLater()
        }}
      />
    </>
  )
}
