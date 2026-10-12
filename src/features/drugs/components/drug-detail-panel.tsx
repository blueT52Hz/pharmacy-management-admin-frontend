import { Link } from '@tanstack/react-router'
import { Ban, Copy, PackagePlus, Pencil, RotateCcw } from 'lucide-react'
import { DRUG_TYPE_LABELS, type DrugListItem } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DrugDetailDescriptionTab } from './drug-detail-description-tab'
import { DrugDetailInfoTab } from './drug-detail-info-tab'
import { DrugDetailMovementsTab } from './drug-detail-movements-tab'
import { DrugBranchStockTab, DrugLotsTab } from './drug-detail-stock-tabs'
import { toCopyValues } from './drug-form-values'
import { useDrugsContext } from './drugs-provider'

/** Nội dung dòng mở rộng: 4 tab + các thao tác trên hàng hóa. */
export function DrugDetailPanel({ drug }: { drug: DrugListItem; onClose: () => void }) {
  const { setOpen, setCurrentRow, setPrefill, setCreateType } = useDrugsContext()
  const canUpdate = useCan('drug:update')
  const canCreate = useCan('drug:create')
  const canDelete = useCan('drug:delete')
  const canReceive = useCan('goods_receipt:write')

  const act = (dialog: 'update' | 'deactivate' | 'activate') => {
    setCurrentRow(drug)
    setOpen(dialog)
  }

  return (
    // stopPropagation: click trong panel không được đóng/mở lại dòng.
    <div className='space-y-3 p-4' onClick={(e) => e.stopPropagation()}>
      <div className='flex flex-wrap items-center gap-2'>
        <h3 className='text-base font-semibold'>{drug.name}</h3>
        <Badge variant='outline'>{DRUG_TYPE_LABELS[drug.type]}</Badge>
        {drug.status === 'inactive' && <Badge variant='secondary'>Ngừng kinh doanh</Badge>}
      </div>
      <Tabs defaultValue='info'>
        <TabsList>
          <TabsTrigger value='info'>Thông tin</TabsTrigger>
          <TabsTrigger value='description'>Mô tả, ghi chú</TabsTrigger>
          <TabsTrigger value='movements'>Thẻ kho</TabsTrigger>
          <TabsTrigger value='stock'>Tồn kho</TabsTrigger>
          {drug.trackLots && <TabsTrigger value='lots'>Lô – HSD</TabsTrigger>}
        </TabsList>
        <TabsContent value='info'><DrugDetailInfoTab drug={drug} /></TabsContent>
        <TabsContent value='description'><DrugDetailDescriptionTab drug={drug} /></TabsContent>
        <TabsContent value='movements'><DrugDetailMovementsTab drugId={drug.id} /></TabsContent>
        <TabsContent value='stock'><DrugBranchStockTab drugId={drug.id} /></TabsContent>
        {drug.trackLots && (
          <TabsContent value='lots'><DrugLotsTab drugId={drug.id} /></TabsContent>
        )}
      </Tabs>
      <div className='flex flex-wrap justify-end gap-2 border-t pt-3'>
        {canReceive && drug.status === 'active' && (
          <Button variant='outline' size='sm' asChild>
            <Link to='/goods-receipts' search={{ newFor: drug.id }}>
              <PackagePlus className='size-4' /> Nhập hàng
            </Link>
          </Button>
        )}
        {canCreate && (
          <Button
            variant='outline'
            size='sm'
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
        {canDelete && drug.status === 'active' && (
          <Button variant='outline' size='sm' onClick={() => act('deactivate')}>
            <Ban className='size-4' /> Ngừng kinh doanh
          </Button>
        )}
        {canDelete && drug.status === 'inactive' && (
          <Button variant='outline' size='sm' onClick={() => act('activate')}>
            <RotateCcw className='size-4' /> Kinh doanh lại
          </Button>
        )}
        {canUpdate && (
          <Button size='sm' onClick={() => act('update')}>
            <Pencil className='size-4' /> Chỉnh sửa
          </Button>
        )}
      </div>
    </div>
  )
}
