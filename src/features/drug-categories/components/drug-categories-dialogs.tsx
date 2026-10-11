import { DrugCategoriesDeleteDialog } from './drug-categories-delete-dialog'
import { DrugCategoriesMutateDrawer } from './drug-categories-mutate-drawer'
import { useDrugCategoriesContext } from './drug-categories-provider'

export function DrugCategoriesDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } =
    useDrugCategoriesContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <DrugCategoriesMutateDrawer
        key='category-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow && (
        <>
          <DrugCategoriesMutateDrawer
            key={`category-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <DrugCategoriesDeleteDialog
            key={`category-delete-${currentRow.id}`}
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
