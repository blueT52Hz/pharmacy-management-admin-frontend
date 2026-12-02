import { useState } from 'react'
import { FileDown, Lock, Tags, Trash2, Unlock, X } from 'lucide-react'
import { toast } from 'sonner'
import type { CustomerListItem } from '@/api/contract'
import { useCustomerGroups } from '@/api/hooks/use-customer-groups'
import { useActivateCustomer, useChangeCustomerGroup, useDeactivateCustomer, useDeleteCustomer } from '@/api/hooks/use-customers'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toInput } from './customer-form-values'
import { downloadCustomersCsv } from './customers-export'
import { useCustomersSearch } from './use-customers-search'

type Pending = 'deactivate' | 'activate' | 'delete' | null

/**
 * Thanh "Đã chọn n khách hàng" (KiotViet): Xuất file đã chọn · Đổi nhóm · Ngừng / Cho phép hoạt động · Xoá.
 * Gọi lần lượt API từng KH (không thêm API hàng loạt), báo "x/n" thành công rồi bỏ chọn.
 */
export function CustomersBulkActions({ selected, onDone }: { selected: CustomerListItem[]; onDone: () => void }) {
  const canUpdate = useCan('customer:update')
  const canDelete = useCan('customer:delete')
  // Chi nhánh ĐANG XEM: nhóm lấy theo chi nhánh đó; xem toàn chuỗi (bản BE) thì không đổi nhóm được.
  const viewBranch = useCustomersSearch().search.branchId
  const chainView = isRealDomain('customer') && viewBranch === 'all'
  const canManage = useCan('customer:manage')
  const { data: groups = [] } = useCustomerGroups(viewBranch)
  const update = useChangeCustomerGroup()
  const deactivate = useDeactivateCustomer()
  const activate = useActivateCustomer()
  const remove = useDeleteCustomer()
  const [pending, setPending] = useState<Pending>(null)
  const [busy, setBusy] = useState(false)

  /** Chạy từng KH; lỗi một KH không dừng các KH còn lại. Trả số thành công. */
  const runEach = async (items: CustomerListItem[], action: (c: CustomerListItem) => Promise<unknown>) => {
    setBusy(true)
    let ok = 0
    for (const c of items) {
      try {
        await action(c)
        ok++
      } catch {
        /* đếm lỗi qua ok < items.length */
      }
    }
    setBusy(false)
    onDone()
    return ok
  }
  const report = (ok: number, total: number, verb: string, failNote = 'không thành công') => {
    if (ok === total) toast.success(`Đã ${verb} ${ok}/${total} khách hàng`)
    else toast.warning(`Đã ${verb} ${ok}/${total} khách hàng — ${total - ok} ${failNote}`)
  }

  // KH thiếu thông tin bắt buộc (Thiết lập → Khách hàng) bị server từ chối khi lưu → báo riêng lý do.
  const changeGroup = async (groupId: string | null) => {
    let missing = 0
    const ok = await runEach(selected, (c) =>
      update.mutateAsync({ id: c.id, input: { ...toInput(c), groupId }, viewBranch }).catch((e) => {
        if (getApiError(e)?.code === 'VALIDATION_ERROR') missing++
        throw e
      })
    )
    const note = missing > 0 && missing === selected.length - ok
      ? 'thiếu thông tin bắt buộc, hãy mở từng khách để bổ sung'
      : 'không thành công'
    report(ok, selected.length, 'đổi nhóm', note)
  }

  // Chỉ gọi cho KH chưa ở trạng thái đích.
  const targets = (kind: 'deactivate' | 'activate') => selected.filter((c) => (kind === 'deactivate' ? c.isActive : !c.isActive))
  const confirm = async () => {
    if (!pending) return
    const kind = pending
    setPending(null)
    if (kind === 'delete') {
      // KH đã có hoá đơn bị server chặn (409 CUSTOMER_IN_USE) → báo riêng; lỗi khác báo chung.
      let inUse = 0
      const ok = await runEach(selected, (c) =>
        remove.mutateAsync(c.id).catch((e) => {
          if (getApiError(e)?.code === 'CUSTOMER_IN_USE') inUse++
          throw e
        })
      )
      const note = inUse === selected.length - ok ? 'đã có hoá đơn, chỉ có thể ngừng hoạt động' : 'không thành công'
      return report(ok, selected.length, 'xoá', note)
    }
    const items = targets(kind)
    const fn = kind === 'deactivate' ? deactivate : activate
    report(await runEach(items, (c) => fn.mutateAsync(c.id)), items.length, kind === 'deactivate' ? 'ngừng hoạt động' : 'cho phép hoạt động')
  }

  return (
    <div className='bg-primary/10 text-primary flex h-8 items-center gap-1 rounded-md ps-3 pe-1 text-sm font-medium'>
      <span className='me-1'>Đã chọn {selected.length} khách hàng</span>
      <Button variant='ghost' size='sm' className='h-6 px-2' onClick={() => downloadCustomersCsv(selected)}>
        <FileDown className='size-3.5' /> Xuất file
      </Button>
      {canUpdate && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='sm' className='h-6 px-2' disabled={busy || chainView}
              title={chainView ? 'Chọn một chi nhánh cụ thể để đổi nhóm' : undefined}><Tags className='size-3.5' /> Đổi nhóm</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='start'>
            <DropdownMenuItem onClick={() => changeGroup(null)}>Chưa có nhóm</DropdownMenuItem>
            {groups.map((g) => <DropdownMenuItem key={g.id} onClick={() => changeGroup(g.id)}>{g.name}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {canManage && targets('deactivate').length > 0 && (
        <Button variant='ghost' size='sm' className='h-6 px-2' disabled={busy} onClick={() => setPending('deactivate')}>
          <Lock className='size-3.5' /> Ngừng hoạt động
        </Button>
      )}
      {canManage && targets('activate').length > 0 && (
        <Button variant='ghost' size='sm' className='h-6 px-2' disabled={busy} onClick={() => setPending('activate')}>
          <Unlock className='size-3.5' /> Cho phép hoạt động
        </Button>
      )}
      {canDelete && (
        <Button variant='ghost' size='sm' className='text-destructive h-6 px-2' disabled={busy} onClick={() => setPending('delete')}>
          <Trash2 className='size-3.5' /> Xoá
        </Button>
      )}
      <Button variant='ghost' size='icon' className='size-6' aria-label='Bỏ chọn' onClick={onDone}><X className='size-3.5' /></Button>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        destructive={pending === 'deactivate' || pending === 'delete'}
        title={pending === 'delete'
          ? `Xoá ${selected.length} khách hàng?`
          : pending === 'deactivate'
            ? `Ngừng hoạt động ${targets('deactivate').length} khách hàng?`
            : `Cho phép hoạt động ${targets('activate').length} khách hàng?`}
        desc={pending === 'delete'
          ? 'Khách hàng sẽ bị xoá khỏi danh mục. Khách hàng đã có hoá đơn sẽ được bỏ qua (chỉ có thể ngừng hoạt động).'
          : pending === 'deactivate'
            ? 'Các khách hàng này sẽ không còn trong ô chọn khi bán hàng. Có thể cho phép hoạt động lại sau.'
            : 'Các khách hàng này sẽ chọn được lại khi bán hàng.'}
        confirmText={pending === 'delete' ? 'Xoá' : pending === 'deactivate' ? 'Ngừng hoạt động' : 'Cho phép hoạt động'}
        handleConfirm={confirm}
      />
    </div>
  )
}
