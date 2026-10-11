import { SuppliersDeactivateDialog } from './suppliers-deactivate-dialog'
import { SuppliersMutateDrawer } from './suppliers-mutate-drawer'
import { useSuppliersContext } from './suppliers-provider'

export function SuppliersDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useSuppliersContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <SuppliersMutateDrawer
        key='supplier-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow && (
        <>
          <SuppliersMutateDrawer
            key={`supplier-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <SuppliersDeactivateDialog
            key={`supplier-deactivate-${currentRow.id}`}
            open={open === 'deactivate'}
            onOpenChange={() => {
              setOpen('deactivate')
              clearRowLater()
            }}
            currentRow={currentRow}
          />
        </>
      )}
    </>
  )
}
