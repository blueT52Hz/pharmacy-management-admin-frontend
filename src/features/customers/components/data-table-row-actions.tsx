import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import type { Customer } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useCustomersContext } from './customers-provider'

type DataTableRowActionsProps = {
  row: Row<Customer>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const customer = row.original
  const { setOpen, setCurrentRow } = useCustomersContext()
  const canUpdate = useCan('customer:update')
  const canDelete = useCan('customer:delete')
  const showDeactivate = canDelete && customer.isActive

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
              setCurrentRow(customer)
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
                setCurrentRow(customer)
                setOpen('deactivate')
              }}
            >
              Ngừng theo dõi
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
