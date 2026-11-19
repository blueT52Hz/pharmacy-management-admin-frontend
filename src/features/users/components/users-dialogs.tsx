import { UserDeleteDialog } from './user-delete-dialog'
import { UserMutateDialog } from './user-mutate-dialog'
import { UserResetPasswordDialog } from './user-reset-password-dialog'
import { UserStatusDialog } from './user-status-dialog'
import { useUsersContext } from './users-provider'

export function UsersDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useUsersContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  return (
    <>
      <UserMutateDialog
        key='user-create'
        open={open === 'create'}
        onOpenChange={() => setOpen('create')}
      />

      {currentRow && (
        <>
          <UserMutateDialog
            key={`user-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <UserStatusDialog
            key={`user-status-${currentRow.id}`}
            open={open === 'status'}
            onOpenChange={() => {
              setOpen('status')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <UserResetPasswordDialog
            key={`user-reset-password-${currentRow.id}`}
            open={open === 'reset-password'}
            onOpenChange={() => {
              setOpen('reset-password')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <UserDeleteDialog
            key={`user-delete-${currentRow.id}`}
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
