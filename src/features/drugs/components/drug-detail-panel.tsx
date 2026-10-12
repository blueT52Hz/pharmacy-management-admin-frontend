import { Link } from '@tanstack/react-router'
import { Ban, Copy, Ellipsis, PackagePlus, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import type { DrugListItem } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DrugDetailDescriptionTab } from './drug-detail-description-tab'
import { DrugDetailInfoTab } from './drug-detail-info-tab'
import { DrugDetailMovementsTab } from './drug-detail-movements-tab'
import { DrugBranchStockTab, DrugLotsTab } from './drug-detail-stock-tabs'
import { toCopyValues } from './drug-form-values'
import { useDrugsContext } from './drugs-provider'

// Tab gạch chân như KiotViet: kẻ dưới cả hàng, tab đang chọn chữ + gạch màu primary.
const TAB_LIST = 'h-auto w-full justify-start gap-0 rounded-none border-b bg-transparent p-0'
const TAB =
  'h-auto flex-none rounded-none border-0 border-b-2 border-transparent px-4 py-2.5 -mb-px text-muted-foreground shadow-none ' +
  'hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none ' +
  'dark:data-[state=active]:border-primary dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-primary'

/** Nội dung dòng mở rộng: 4 tab + các thao tác trên hàng hóa. */
export function DrugDetailPanel({ drug }: { drug: DrugListItem; onClose: () => void }) {
  const { setOpen, setCurrentRow, setPrefill, setCreateType } = useDrugsContext()
  const canUpdate = useCan('drug:update')
  const canCreate = useCan('drug:create')
  const canDelete = useCan('drug:delete')
  const canReceive = useCan('goods_receipt:write')
  const showReceive = canReceive && drug.status === 'active'

  const act = (dialog: 'update' | 'deactivate' | 'activate' | 'delete') => {
    setCurrentRow(drug)
    setOpen(dialog)
  }

  return (
    // stopPropagation: click trong panel không được đóng/mở lại dòng.
    // Tên/nhóm/chip nằm trong tab Thông tin như KiotViet.
    <div className='border-l-primary space-y-3 border-l-2 px-4 pt-2 pb-3' onClick={(e) => e.stopPropagation()}>
      <Tabs defaultValue='info' className='gap-4'>
        <TabsList className={TAB_LIST}>
          <TabsTrigger value='info' className={TAB}>Thông tin</TabsTrigger>
          <TabsTrigger value='description' className={TAB}>Mô tả, ghi chú</TabsTrigger>
          <TabsTrigger value='movements' className={TAB}>Thẻ kho</TabsTrigger>
          <TabsTrigger value='stock' className={TAB}>Tồn kho</TabsTrigger>
          {drug.trackLots && <TabsTrigger value='lots' className={TAB}>Lô – HSD</TabsTrigger>}
        </TabsList>
        <TabsContent value='info'><DrugDetailInfoTab drug={drug} /></TabsContent>
        <TabsContent value='description'><DrugDetailDescriptionTab drug={drug} /></TabsContent>
        <TabsContent value='movements'><DrugDetailMovementsTab drugId={drug.id} /></TabsContent>
        <TabsContent value='stock'><DrugBranchStockTab drugId={drug.id} /></TabsContent>
        {drug.trackLots && (
          <TabsContent value='lots'><DrugLotsTab drugId={drug.id} /></TabsContent>
        )}
      </Tabs>
      {/* Footer như KiotViet: trái là nút chữ (Xóa, Sao chép), phải là Chỉnh sửa + menu "…" (Nhập hàng, Ngừng/Kinh doanh lại) */}
      <div className='-mx-4 flex flex-wrap items-center justify-between gap-2 border-t px-4 pt-3'>
        <div className='flex flex-wrap gap-1'>
          {canDelete && (
            <Button variant='ghost' size='sm' className='text-muted-foreground' onClick={() => act('delete')}>
              <Trash2 className='size-4' /> Xóa
            </Button>
          )}
          {canCreate && (
            <Button
              variant='ghost'
              size='sm'
              className='text-muted-foreground'
              onClick={() => {
                setCurrentRow(null)
                setCreateType(drug.type)
                setPrefill(toCopyValues(drug))
                setOpen('create')
              }}
            >
              <Copy className='size-4' /> Sao chép
            </Button>
          )}
        </div>
        <div className='flex gap-2'>
          {canUpdate && (
            <Button size='sm' onClick={() => act('update')}>
              <Pencil className='size-4' /> Chỉnh sửa
            </Button>
          )}
          {(showReceive || canDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant='outline' size='icon' className='size-8' aria-label='Thao tác khác'>
                  <Ellipsis className='size-4' />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end' side='top'>
                {showReceive && (
                  <DropdownMenuItem asChild>
                    <Link to='/goods-receipts' search={{ newFor: drug.id }}>
                      <PackagePlus className='size-4' /> Nhập hàng
                    </Link>
                  </DropdownMenuItem>
                )}
                {canDelete && drug.status === 'active' && (
                  <DropdownMenuItem onClick={() => act('deactivate')}>
                    <Ban className='size-4' /> Ngừng kinh doanh
                  </DropdownMenuItem>
                )}
                {canDelete && drug.status === 'inactive' && (
                  <DropdownMenuItem onClick={() => act('activate')}>
                    <RotateCcw className='size-4' /> Kinh doanh lại
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  )
}
