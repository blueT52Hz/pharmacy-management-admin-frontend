import { DrugsDeactivateDialog } from './drugs-deactivate-dialog'
import { DrugsDeleteDialog } from './drugs-delete-dialog'
import { DrugsMutateDrawer } from './drugs-mutate-drawer'
import { useDrugsContext } from './drugs-provider'

export function DrugsDialogs() {
  const {
    open, setOpen, currentRow, setCurrentRow,
    createType, prefill, setPrefill, prefillNational, setPrefillNational,
  } = useDrugsContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  // Key đổi theo nguồn điền sẵn → form dựng lại với defaultValues mới.
  const createSource = prefill
    ? 'copy'
    : prefillNational
      ? `dqg-${prefillNational.nationalDrugId}`
      : 'new'

  return (
    <>
      <DrugsMutateDrawer
        key={`drug-create-${createType}-${createSource}`}
        open={open === 'create'}
        onOpenChange={() => {
          setOpen('create')
          setPrefill(null)
          setPrefillNational(null)
        }}
        createType={createType}
        prefill={prefill}
        prefillNational={prefillNational}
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

          <DrugsDeleteDialog
            key={`drug-delete-${currentRow.id}`}
            open={open === 'delete'}
            onOpenChange={() => {
              setOpen('delete')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <DrugsDeactivateDialog
            key={`drug-activate-${currentRow.id}`}
            mode='activate'
            open={open === 'activate'}
            onOpenChange={() => {
              setOpen('activate')
              clearRowLater()
            }}
            currentRow={currentRow}
          />
        </>
      )}
    </>
  )
}
