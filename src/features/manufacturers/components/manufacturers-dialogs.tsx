import { ManufacturerDeleteDialog } from './manufacturer-delete-dialog'
import { ManufacturerMutateDialog } from './manufacturer-mutate-dialog'
import { ManufacturerStatusDialog } from './manufacturer-status-dialog'
import { useManufacturersContext } from './manufacturers-provider'

export function ManufacturersDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useManufacturersContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <ManufacturerMutateDialog
        key='manufacturer-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow && (
        <>
          <ManufacturerMutateDialog
            key={`manufacturer-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <ManufacturerStatusDialog
            key={`manufacturer-status-${currentRow.id}`}
            open={open === 'status'}
            onOpenChange={() => {
              setOpen('status')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <ManufacturerDeleteDialog
            key={`manufacturer-delete-${currentRow.id}`}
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
