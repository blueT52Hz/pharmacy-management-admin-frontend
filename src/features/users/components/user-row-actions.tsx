import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { User } from '@/api/contract'
import { useRoles } from '@/api/hooks/use-roles'
import { useCan, useSession } from '@/hooks/use-can'
import { canManageUser } from '@/lib/rbac-guards'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useUsersContext } from './users-provider'

export function UserRowActions({ user }: { user: User }) {
  const session = useSession()
  const { data: roles = [] } = useRoles()
  const canUpdate = useCan('user:update')
  const canDelete = useCan('user:delete')
  const { setOpen, setCurrentRow } = useUsersContext()

  // Không tự sửa/khoá/xoá chính mình, không đụng người có quyền cao hơn.
  const manageable = !!session && canManageUser(session, user, roles)
  if (!manageable || (!canUpdate && !canDelete)) return null

  const open = (type: 'update' | 'status' | 'delete') => {
    setCurrentRow(user)
    setOpen(type)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'>
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-44'>
        {canUpdate && (
          <>
            <DropdownMenuItem onClick={() => open('update')}>Sửa</DropdownMenuItem>
            <DropdownMenuItem onClick={() => open('status')}>
              {user.isActive ? 'Khoá tài khoản' : 'Mở khoá'}
            </DropdownMenuItem>
          </>
        )}
        {canDelete && (
          <>
            {canUpdate && <DropdownMenuSeparator />}
            <DropdownMenuItem variant='destructive' onClick={() => open('delete')}>
              Xoá
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
