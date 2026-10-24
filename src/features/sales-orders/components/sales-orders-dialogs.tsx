import { ReceiptPrint } from '@/features/pos/components/receipt-print'
import { isRealDomain } from '@/api/real-domains'
import { SalesOrderBePayDialog } from './sales-order-be-pay-dialog'
import { SalesOrderDetailDialog } from './sales-order-detail-dialog'
import { useSalesOrdersContext } from './sales-orders-provider'
import {
  SalesOrdersBeCancelDialog,
  SalesOrdersCancelDraftDialog,
  SalesOrdersCompleteDialog,
  SalesOrdersVoidDialog,
} from './sales-orders-void-dialog'

export function SalesOrdersDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useSalesOrdersContext()
  const be = isRealDomain('sales-order')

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

      {/* Chế độ BE: Hoàn tất = thu tiền (hình thức + mã GD), Huỷ = có lý do; mock giữ ConfirmDialog. */}
      {be ? (
        <SalesOrderBePayDialog
          key={`so-be-pay-${currentRow.id}`}
          open={open === 'complete'}
          onOpenChange={() => {
            setOpen('complete')
            clearRowLater()
          }}
          order={currentRow}
        />
      ) : (
        <SalesOrdersCompleteDialog
          key={`so-complete-${currentRow.id}`}
          open={open === 'complete'}
          onOpenChange={() => {
            setOpen('complete')
            clearRowLater()
          }}
          order={currentRow}
        />
      )}

      {(() => {
        const Cancel = be ? SalesOrdersBeCancelDialog : SalesOrdersCancelDraftDialog
        return (
          <Cancel
            key={`so-cancel-draft-${currentRow.id}`}
            open={open === 'cancel-draft'}
            onOpenChange={() => {
              setOpen('cancel-draft')
              clearRowLater()
            }}
            order={currentRow}
          />
        )
      })()}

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
