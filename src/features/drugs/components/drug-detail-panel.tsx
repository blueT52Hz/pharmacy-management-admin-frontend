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
import { DrugStockMockNote } from './drug-detail-mock-stock-note'
import { DrugBranchStockTab, DrugLotsTab } from './drug-detail-stock-tabs'
import { toCopyValues } from './drug-form-values'
import { useDrugsContext } from './drugs-provider'
import { UNDERLINE_TAB, UNDERLINE_TAB_LIST } from './underline-tabs-classes'

const TAB_LIST = UNDERLINE_TAB_LIST
const TAB = UNDERLINE_TAB

/** Nội dung dòng mở rộng: 4 tab + các thao tác trên hàng hóa. */
export function DrugDetailPanel({ drug }: { drug: DrugListItem; onClose: () => void }) {
  const { setOpen, setCurrentRow, setPrefill, setCreateType, setLeafletDraftId } = useDrugsContext()
  const canUpdate = useCan('product:update')
  const canCreate = useCan('product:create')
  const canDelete = useCan('product:delete')
  const canReceive = useCan('goods-receipt:create')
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
        {/* Ba tab kho: chế độ BE có thêm dòng ghi chú "dữ liệu kho minh hoạ (mock)" ở đầu. */}
        <TabsContent value='movements'>
          <DrugStockMockNote><DrugDetailMovementsTab drugId={drug.id} /></DrugStockMockNote>
        </TabsContent>
        <TabsContent value='stock'>
          <DrugStockMockNote><DrugBranchStockTab drugId={drug.id} minStock={drug.minStock} /></DrugStockMockNote>
        </TabsContent>
        {drug.trackLots && (
          <TabsContent value='lots'>
            <DrugStockMockNote><DrugLotsTab drugId={drug.id} drugName={drug.name} /></DrugStockMockNote>
          </TabsContent>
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
                setLeafletDraftId(null)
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
                    <Link to='/goods-receipts/new' search={{ drugIds: drug.id }}>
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
