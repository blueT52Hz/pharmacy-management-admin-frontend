import { useState } from 'react'
import { Lock, Pencil, Trash2, Unlock } from 'lucide-react'
import type { CustomerListItem } from '@/api/contract'
import { useHealthRecordsEnabled } from '@/api/hooks/use-health-records'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UNDERLINE_TAB, UNDERLINE_TAB_LIST } from '@/features/drugs/components/underline-tabs-classes'
import { CustomerAddressesTab } from './customer-addresses-tab'
import { CustomerFormDialog } from './customer-form-dialog'
import { CustomerHealthTab } from './customer-health-tab'
import { CustomerInfoTab } from './customer-info-tab'
import { CustomerOrdersTab } from './customer-orders-tab'
import { useCustomersSearch } from './use-customers-search'
import { useCustomerStatusActions } from './use-customer-status-actions'

/**
 * Chi tiết mở ngay dưới dòng — cùng khuôn NCC: tab gạch chân (KiotViet),
 * footer: trái Xoá, phải Chỉnh sửa + Ngừng/Cho phép hoạt động.
 * Tab Lịch sử bán cần order:read; tab Bệnh sử cần health-record:read (chỉ bản BE thật).
 */
export function CustomerRowDetail({ customer: c }: { customer: CustomerListItem }) {
  const canSeeOrders = useCan('order:read')
  const canSeeHealth = useHealthRecordsEnabled()
  const canUpdate = useCan('customer:update')
  const canDelete = useCan('customer:delete')
  // Ngừng/cho phép hoạt động cần customer:manage (BE gate); xoá vẫn customer:delete.
  const canManage = useCan('customer:manage')
  // Chi nhánh ĐANG XEM trên danh sách (URL): tab Lịch sử và form sửa theo đó, không theo chi nhánh làm việc.
  const viewBranch = useCustomersSearch().search.branchId
  const [editing, setEditing] = useState(false)
  const actions = useCustomerStatusActions()

  return (
    // stopPropagation: click trong panel không đóng/mở lại dòng.
    <div className='border-l-primary space-y-3 border-l-2 px-4 pt-2 pb-3' onClick={(e) => e.stopPropagation()}>
      <Tabs defaultValue='info' className='gap-4'>
        <TabsList className={UNDERLINE_TAB_LIST}>
          <TabsTrigger value='info' className={UNDERLINE_TAB}>Thông tin</TabsTrigger>
          {canSeeOrders && <TabsTrigger value='orders' className={UNDERLINE_TAB}>Lịch sử bán hàng</TabsTrigger>}
          <TabsTrigger value='addresses' className={UNDERLINE_TAB}>Địa chỉ nhận hàng</TabsTrigger>
          {canSeeHealth && <TabsTrigger value='health' className={UNDERLINE_TAB}>Bệnh sử</TabsTrigger>}
        </TabsList>
        <TabsContent value='info'><CustomerInfoTab customer={c} /></TabsContent>
        {canSeeOrders && (
          <TabsContent value='orders'><CustomerOrdersTab customerId={c.id} customerCode={c.code} viewBranch={viewBranch} /></TabsContent>
        )}
        <TabsContent value='addresses'><CustomerAddressesTab customer={c} /></TabsContent>
        {canSeeHealth && <TabsContent value='health'><CustomerHealthTab customer={c} /></TabsContent>}
      </Tabs>
      {(canDelete || canUpdate || canManage) && (
        <div className='-mx-4 flex flex-wrap items-center justify-between gap-2 border-t px-4 pt-3'>
          <div>
            {canDelete && (
              <Button variant='ghost' size='sm' className='text-muted-foreground' onClick={() => actions.requestDelete(c)}>
                <Trash2 className='size-4' /> Xoá
              </Button>
            )}
          </div>
          <div className='flex gap-2'>
            {canUpdate && (
              <Button size='sm' onClick={() => setEditing(true)}>
                <Pencil className='size-4' /> Chỉnh sửa
              </Button>
            )}
            {canManage && (c.isActive ? (
              <Button variant='outline' size='sm' onClick={() => actions.requestDeactivate(c)}>
                <Lock className='size-4' /> Ngừng hoạt động
              </Button>
            ) : (
              <Button variant='outline' size='sm' disabled={actions.activating} onClick={() => actions.activateNow(c)}>
                <Unlock className='size-4' /> Cho phép hoạt động
              </Button>
            ))}
          </div>
        </div>
      )}
      <CustomerFormDialog open={editing} onOpenChange={setEditing} customer={c} viewBranch={viewBranch} />
      {actions.dialog}
    </div>
  )
}
