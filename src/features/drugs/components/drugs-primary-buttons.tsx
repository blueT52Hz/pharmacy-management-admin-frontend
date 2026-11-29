import { ChevronDown, Plus } from 'lucide-react'
import type { DrugType } from '@/api/contract'
import { isLeafletImportEnabled } from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useCan } from '@/hooks/use-can'
import { LeafletDraftsButton } from '../leaflet/leaflet-drafts-button'
import { useDrugsContext } from './drugs-provider'

/** "Tạo mới ▾": chọn Thuốc hoặc Hàng hóa trước khi mở form. */
export function DrugsPrimaryButtons() {
  const { setOpen, setCreateType, setCurrentRow, setLeafletDraftId } = useDrugsContext()
  const canCreate = useCan('product:create')
  // Không có quyền thêm thì chỉ xem danh sách.
  if (!canCreate) return null
  const leafletEnabled = isLeafletImportEnabled()
  const start = (type: DrugType) => {
    setCurrentRow(null)
    // Tạo thường: không mang theo bản nháp tờ HDSD còn sót.
    setLeafletDraftId(null)
    setCreateType(type)
    setOpen('create')
  }
  return (
    <div className='flex items-center gap-2'>
      {leafletEnabled && <LeafletDraftsButton />}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button data-tour='products-add'><Plus className='size-4' /> Tạo mới <ChevronDown className='size-4' /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuItem onClick={() => start('drug')}>Thuốc</DropdownMenuItem>
          {leafletEnabled && (
            <DropdownMenuItem onClick={() => setOpen('leaflet-upload')}>Thuốc từ ảnh HDSD</DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => start('goods')}>Hàng hóa</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
