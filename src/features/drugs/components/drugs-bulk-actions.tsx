import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Ellipsis, FileDown, PackagePlus, X } from 'lucide-react'
import type { DrugListItem } from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useUnits } from '@/api/hooks/use-units'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DrugsBulkConfirmDialog, type BulkKind } from './drugs-bulk-confirm-dialog'
import { downloadDrugsCsv } from './drugs-export-csv'

const BE_UNSUPPORTED_TITLE = 'BE chưa hỗ trợ'

/**
 * Thanh thao tác khi đã tick checkbox (như KiotViet): "Đã chọn N ✕", Xuất file, Nhập hàng,
 * và menu "…" gồm Đổi nhóm hàng, Cho phép/Ngừng kinh doanh, Xóa.
 * `selected` gồm cả hàng ở trang khác (bảng giữ lại dữ liệu hàng đã chọn).
 */
export function DrugsBulkActions({ selected, onClear }: { selected: DrugListItem[]; onClear: () => void }) {
  const canUpdate = useCan('product:update')
  const canDelete = useCan('product:delete')
  const canReceive = useCan('goods-receipt:create')
  const { data: categories } = useDrugCategories()
  const { data: units } = useUnits()
  const [kind, setKind] = useState<BulkKind | null>(null)
  const beMode = isProductFromBe()
  const ids = selected.map((d) => d.id)
  // Phiếu nhập chỉ nhận hàng đang kinh doanh.
  const receivable = selected.filter((d) => d.status === 'active').map((d) => d.id)

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <span className='text-primary text-sm font-medium'>Đã chọn {selected.length}</span>
      <Button variant='ghost' size='icon' className='size-7 rounded-full' aria-label='Bỏ chọn tất cả' onClick={onClear}>
        <X className='size-4' />
      </Button>
      <Button variant='outline' size='sm' onClick={() => downloadDrugsCsv(selected, categories, units)}>
        <FileDown className='size-4' /> Xuất file
      </Button>
      {canReceive && receivable.length > 0 && (
        <Button variant='outline' size='sm' asChild>
          <Link to='/goods-receipts/new' search={{ drugIds: receivable.join(',') }}>
            <PackagePlus className='size-4' /> Nhập hàng
          </Link>
        </Button>
      )}
      {(canUpdate || canDelete) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='outline' size='icon' className='size-8' aria-label='Thao tác khác với hàng đã chọn'>
              <Ellipsis className='size-4' />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            {canUpdate && (
              // Chế độ BE: đổi nhóm hàng loạt chưa hỗ trợ. Item disabled không nhận hover → title đặt ở span bọc ngoài.
              <span title={beMode ? BE_UNSUPPORTED_TITLE : undefined} className='block'>
                <DropdownMenuItem disabled={beMode} onClick={() => setKind('change_category')}>
                  Đổi nhóm hàng
                </DropdownMenuItem>
              </span>
            )}
            {canDelete && (
              <>
                <DropdownMenuItem onClick={() => setKind('activate')}>Cho phép kinh doanh</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setKind('deactivate')}>Ngừng kinh doanh</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant='destructive' onClick={() => setKind('delete')}>Xóa</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <DrugsBulkConfirmDialog key={kind ?? 'none'} kind={kind} ids={ids} items={selected} onClose={() => setKind(null)} onDone={onClear} />
    </div>
  )
}
