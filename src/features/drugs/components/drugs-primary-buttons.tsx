import { ChevronDown, Plus } from 'lucide-react'
import type { DrugType } from '@/api/contract'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useCan } from '@/hooks/use-can'
import { useDrugsContext } from './drugs-provider'

/**
 * "Tạo mới ▾": chọn Thuốc hoặc Hàng hóa trước khi mở form. Thuốc (thông tin dược) thêm ở Danh sách thuốc; ở đây hàng
 * thuốc chỉ chọn thuốc trong danh mục.
 */
export function DrugsPrimaryButtons() {
  const { setOpen, setCreateType, setCurrentRow } = useDrugsContext()
  const canCreate = useCan('product:create')
  // Không có quyền thêm thì chỉ xem danh sách.
  if (!canCreate) return null
  const start = (type: DrugType) => {
    setCurrentRow(null)
    setCreateType(type)
    setOpen('create')
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button data-tour='products-add'><Plus className='size-4' /> Tạo mới <ChevronDown className='size-4' /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem onClick={() => start('drug')}>Thuốc</DropdownMenuItem>
        <DropdownMenuItem onClick={() => start('goods')}>Hàng hóa</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
