import { DrugsDeactivateDialog } from './drugs-deactivate-dialog'
import { DrugsMutateDrawer } from './drugs-mutate-drawer'
import { useDrugsContext } from './drugs-provider'

export function DrugsDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useDrugsContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <DrugsMutateDrawer
        key='drug-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow && (
        <>
          <DrugsMutateDrawer
            key={`drug-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <DrugsDeactivateDialog
            key={`drug-deactivate-${currentRow.id}`}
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
