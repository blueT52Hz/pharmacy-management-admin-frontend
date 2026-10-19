import { BranchDeleteDialog } from './branch-delete-dialog'
import { BranchMutateDialog } from './branch-mutate-dialog'
import { BranchStatusDialog } from './branch-status-dialog'
import { useBranchesContext } from './branches-provider'

export function BranchesDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useBranchesContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <BranchMutateDialog
        key='branch-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow && (
        <>
          <BranchMutateDialog
            key={`branch-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <BranchStatusDialog
            key={`branch-status-${currentRow.id}`}
            open={open === 'status'}
            onOpenChange={() => {
              setOpen('status')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <BranchDeleteDialog
            key={`branch-delete-${currentRow.id}`}
            open={open === 'delete'}
            onOpenChange={() => {
              setOpen('delete')
              clearRowLater()
            }}
            currentRow={currentRow}
          />
        </>
      )}
    </>
  )
}
