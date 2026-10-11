import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import type { DrugWithUnits } from '@/api/contract'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useCan } from '@/hooks/use-can'
import { useDrugsContext } from './drugs-provider'

type DataTableRowActionsProps = {
  row: Row<DrugWithUnits>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const drug = row.original
  const { setOpen, setCurrentRow } = useDrugsContext()
  const canUpdate = useCan('drug:update')
  const canDelete = useCan('drug:delete')
  const showDeactivate = canDelete && drug.status === 'active'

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
              setCurrentRow(drug)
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
                setCurrentRow(drug)
                setOpen('deactivate')
              }}
            >
              Ngừng kinh doanh
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
