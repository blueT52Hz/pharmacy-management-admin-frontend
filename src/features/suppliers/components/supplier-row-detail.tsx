import { useState } from 'react'
import { Lock, Pencil, Trash2, Unlock } from 'lucide-react'
import type { SupplierListItem } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UNDERLINE_TAB, UNDERLINE_TAB_LIST } from '@/features/drugs/components/underline-tabs-classes'
import { SupplierDebtTab } from './supplier-debt-tab'
import { SupplierFormDialog } from './supplier-form-dialog'
import { SupplierInfoTab } from './supplier-info-tab'
import { SupplierReceiptsTab } from './supplier-receipts-tab'
import { useSupplierStatusActions } from './use-supplier-status-actions'

/**
 * Chi tiết mở ngay dưới dòng — cùng khuôn chi tiết Hàng hóa: tab gạch chân (KiotViet),
 * footer cố định: trái nút chữ Xóa, phải Chỉnh sửa + Ngừng/Cho phép hoạt động. Tab Nợ cần supplier_debt:view.
 */
export function SupplierRowDetail({ supplier: s }: { supplier: SupplierListItem }) {
  const canSeeReceipts = useCan('goods_receipt:view')
  const canSeeDebt = useCan('supplier_debt:view')
  const canUpdate = useCan('supplier:update')
  const canDelete = useCan('supplier:delete')
  const [editing, setEditing] = useState(false)
  const actions = useSupplierStatusActions()

  return (
    // stopPropagation: click trong panel không đóng/mở lại dòng.
    <div className='border-l-primary space-y-3 border-l-2 px-4 pt-2 pb-3' onClick={(e) => e.stopPropagation()}>
      <Tabs defaultValue='info' className='gap-4'>
        <TabsList className={UNDERLINE_TAB_LIST}>
          <TabsTrigger value='info' className={UNDERLINE_TAB}>Thông tin</TabsTrigger>
          {canSeeReceipts && <TabsTrigger value='receipts' className={UNDERLINE_TAB}>Lịch sử nhập hàng</TabsTrigger>}
          {canSeeDebt && <TabsTrigger value='debt' className={UNDERLINE_TAB}>Nợ cần trả nhà cung cấp</TabsTrigger>}
        </TabsList>
        <TabsContent value='info'><SupplierInfoTab supplier={s} /></TabsContent>
        {canSeeReceipts && (
          <TabsContent value='receipts'><SupplierReceiptsTab supplierId={s.id} supplierCode={s.code} /></TabsContent>
        )}
        {canSeeDebt && (
          <TabsContent value='debt'><SupplierDebtTab supplier={s} /></TabsContent>
        )}
      </Tabs>
      {(canDelete || canUpdate) && (
        <div className='-mx-4 flex flex-wrap items-center justify-between gap-2 border-t px-4 pt-3'>
          <div>
            {canDelete && (
              <Button variant='ghost' size='sm' className='text-muted-foreground' onClick={() => actions.requestDelete(s)}>
                <Trash2 className='size-4' /> Xóa
              </Button>
            )}
          </div>
          <div className='flex gap-2'>
            {canUpdate && (
              <Button size='sm' onClick={() => setEditing(true)}>
                <Pencil className='size-4' /> Chỉnh sửa
              </Button>
            )}
            {canDelete && (s.isActive ? (
              <Button variant='outline' size='sm' onClick={() => actions.requestDeactivate(s)}>
                <Lock className='size-4' /> Ngừng hoạt động
              </Button>
            ) : (
              <Button variant='outline' size='sm' disabled={actions.activating} onClick={() => actions.activateNow(s)}>
                <Unlock className='size-4' /> Cho phép hoạt động
              </Button>
            ))}
          </div>
        </div>
      )}
      <SupplierFormDialog open={editing} onOpenChange={setEditing} supplier={s} />
      {actions.dialog}
    </div>
  )
}
