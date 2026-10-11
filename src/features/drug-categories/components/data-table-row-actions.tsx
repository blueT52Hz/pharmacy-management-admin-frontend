import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import type { DrugCategory } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDrugCategoriesContext } from './drug-categories-provider'

type DataTableRowActionsProps = {
  row: Row<DrugCategory>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const category = row.original
  const { setOpen, setCurrentRow } = useDrugCategoriesContext()
  const canUpdate = useCan('drug_category:update')
  const canDelete = useCan('drug_category:delete')

  // Không có hành động nào → không render cả nút menu.
  if (!canUpdate && !canDelete) return null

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
              setCurrentRow(category)
              setOpen('update')
            }}
          >
            Sửa
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            {canUpdate && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant='destructive'
              onClick={() => {
                setCurrentRow(category)
                setOpen('delete')
              }}
            >
              Xoá
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
