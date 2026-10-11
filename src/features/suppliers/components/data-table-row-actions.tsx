import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import type { Supplier } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSuppliersContext } from './suppliers-provider'

type DataTableRowActionsProps = {
  row: Row<Supplier>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const supplier = row.original
  const { setOpen, setCurrentRow } = useSuppliersContext()
  const canUpdate = useCan('supplier:update')
  const canDelete = useCan('supplier:delete')
  const showDeactivate = canDelete && supplier.isActive

  // Không có hành động nào → không render cả nút menu.
  if (!canUpdate && !showDeactivate) return null

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'
        >
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-48'>
        {canUpdate && (
          <DropdownMenuItem
            onClick={() => {
              setCurrentRow(supplier)
              setOpen('update')
            }}
          >
            Sửa
          </DropdownMenuItem>
        )}
        {showDeactivate && (
          <>
            {canUpdate && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant='destructive'
              onClick={() => {
                setCurrentRow(supplier)
                setOpen('deactivate')
              }}
            >
              Ngừng hợp tác
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
