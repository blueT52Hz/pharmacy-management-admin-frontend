import type { StockCountDetail } from '@/api/contract'
import { CompleteCountDialog } from './complete-count-dialog'
import { CountEntrySheet } from './count-entry-sheet'
import { CountResultDialog } from './count-result-dialog'
import { StockCountCreateSheet } from './stock-count-create-sheet'
import { CancelCountDialog, StartCountDialog } from './stock-count-transition-dialogs'
import { useStockCountsContext, type StockCountsDialogType } from './stock-counts-provider'

type RowDialog = React.ComponentType<{
  open: boolean
  onOpenChange: (open: boolean) => void
  count: StockCountDetail
}>

/** Mọi dialog theo phiếu nhận cùng props; mỗi loại một `open` riêng. */
const rowDialogs: [StockCountsDialogType, RowDialog][] = [
  ['start', StartCountDialog],
  ['entry', CountEntrySheet],
  ['complete', CompleteCountDialog],
  ['view', CountResultDialog],
  ['cancel', CancelCountDialog],
]

export function StockCountsDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useStockCountsContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <StockCountCreateSheet
        key='stock-count-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow &&
        rowDialogs.map(([type, Dialog]) => (
          <Dialog
            key={`stock-count-${type}-${currentRow.id}-${currentRow.status}`}
            open={open === type}
            onOpenChange={() => {
              setOpen(type)
              clearRowLater()
            }}
            count={currentRow}
          />
        ))}
    </>
  )
}
