import { DrugCategoriesDeleteDialog } from './drug-categories-delete-dialog'
import { DrugCategoriesMutateDialog } from './drug-categories-mutate-dialog'
import { useDrugCategoriesContext } from './drug-categories-provider'

export function DrugCategoriesDialogs() {
  const {
    open,
    setOpen,
    currentRow,
    setCurrentRow,
    presetParentId,
    setPresetParentId,
  } = useDrugCategoriesContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <DrugCategoriesMutateDialog
        key='category-create'
        open={open === 'create'}
        presetParentId={presetParentId}
        onOpenChange={() => {
          setOpen('create')
          setPresetParentId(null) // đóng hộp thoại tạo → bỏ nhóm cha điền sẵn
        }}
      />

      {currentRow && (
        <>
          <DrugCategoriesMutateDialog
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
