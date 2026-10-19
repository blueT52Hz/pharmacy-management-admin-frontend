import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { Unit } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useUnitsContext } from './units-provider'

/** Người không có quyền sửa/xoá đơn vị thì không thấy menu. */
export function UnitRowActions({ unit }: { unit: Unit }) {
  const canUpdate = useCan('unit:update')
  const canDelete = useCan('unit:delete')
  const { setOpen, setCurrentRow } = useUnitsContext()

  if (!canUpdate && !canDelete) return null

  const open = (type: 'update' | 'delete') => {
    setCurrentRow(unit)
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
      <DropdownMenuContent align='end' className='w-40'>
        {canUpdate && <DropdownMenuItem onClick={() => open('update')}>Sửa</DropdownMenuItem>}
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
