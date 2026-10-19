import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { Manufacturer } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useManufacturersContext } from './manufacturers-provider'

/** Người không có quyền sửa/xoá nhà sản xuất thì không thấy menu. */
export function ManufacturerRowActions({ manufacturer }: { manufacturer: Manufacturer }) {
  const canUpdate = useCan('manufacturer:update')
  const canDelete = useCan('manufacturer:delete')
  const { setOpen, setCurrentRow } = useManufacturersContext()

  if (!canUpdate && !canDelete) return null

  const open = (type: 'update' | 'status' | 'delete') => {
    setCurrentRow(manufacturer)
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
              {manufacturer.status === 'ACTIVE' ? 'Ngừng hoạt động' : 'Kích hoạt'}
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
