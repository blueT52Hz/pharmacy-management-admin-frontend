import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { Branch } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useBranchesContext } from './branches-provider'

/** Mặc định chỉ SUPER_ADMIN / ADMIN có quyền ghi chi nhánh — người khác không thấy menu. */
export function BranchRowActions({ branch }: { branch: Branch }) {
  const canUpdate = useCan('branch:update')
  const canDelete = useCan('branch:delete')
  const { setOpen, setCurrentRow } = useBranchesContext()

  if (!canUpdate && !canDelete) return null

  const open = (type: 'update' | 'status' | 'delete') => {
    setCurrentRow(branch)
    setOpen(type)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button data-tour='branches-row-actions' variant='ghost' className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'>
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-44'>
        {canUpdate && (
          <>
            <DropdownMenuItem onClick={() => open('update')}>Sửa</DropdownMenuItem>
            <DropdownMenuItem onClick={() => open('status')}>
              {branch.status === 'ACTIVE' ? 'Ngừng hoạt động' : 'Kích hoạt'}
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
