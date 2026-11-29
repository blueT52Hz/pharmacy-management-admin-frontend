import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import type { NationalDrugRow } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNationalDrugsContext } from './national-drugs-provider'

/** Menu Sửa / Xoá của dòng thuốc tự thêm. Thuốc CSDL Dược (chỉ đồng bộ ghi) không có menu. */
export function NationalDrugRowActions({ row }: { row: NationalDrugRow }) {
  const { setOpen, setCurrentRow } = useNationalDrugsContext()
  const canUpdate = useCan('product:update')
  if (row.source !== 'MANUAL' || !row.drugId || !canUpdate || !isRealDomain('national-drug')) return null
  const openDialog = (dialog: 'edit' | 'delete') => {
    setCurrentRow(row)
    setOpen(dialog)
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' className='size-7' aria-label={`Thao tác với ${row.name}`}>
          <MoreHorizontal className='size-4' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem onClick={() => openDialog('edit')}>
          <Pencil className='size-4' /> Sửa
        </DropdownMenuItem>
        <DropdownMenuItem variant='destructive' onClick={() => openDialog('delete')}>
          <Trash2 className='size-4' /> Xoá
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
