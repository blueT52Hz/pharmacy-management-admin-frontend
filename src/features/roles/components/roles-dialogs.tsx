import { RoleDeleteDialog } from './role-delete-dialog'
import { RoleCreateDialog } from './role-create-dialog'
import { RolePermissionsDialog } from './role-permissions-dialog'
import { useRolesContext } from './roles-provider'

export function RolesDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useRolesContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <RoleCreateDialog
        key='role-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow && (
        <>
          <RolePermissionsDialog
            key={`role-update-${currentRow.code}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <RoleDeleteDialog
            key={`role-delete-${currentRow.code}`}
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
