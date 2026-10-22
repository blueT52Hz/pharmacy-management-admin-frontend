import { useState } from 'react'
import { FileDown, Lock, Tags, Trash2, Unlock, X } from 'lucide-react'
import { toast } from 'sonner'
import type { SupplierListItem } from '@/api/contract'
import { useSupplierGroups } from '@/api/hooks/use-supplier-groups'
import { useActivateSupplier, useDeactivateSupplier, useDeleteSupplier, useUpdateSupplier } from '@/api/hooks/use-suppliers'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { BeMissing } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toInput } from './supplier-form-dialog'
import { downloadSuppliersCsv } from './suppliers-export'

type Pending = 'deactivate' | 'activate' | 'delete' | null

/**
 * Thanh "Đã chọn n nhà cung cấp" (KiotViet): Xuất file đã chọn · Đổi nhóm · Ngừng / Cho phép hoạt động.
 * Gọi lần lượt API từng NCC (không thêm API hàng loạt), báo "x/n" thành công rồi bỏ chọn.
 */
export function SuppliersBulkActions({ selected, onDone }: { selected: SupplierListItem[]; onDone: () => void }) {
  const canUpdate = useCan('supplier:update')
  const canDelete = useCan('supplier:delete')
  const canSeeDebt = useCan('supplier-debt:read')
  const beMode = isRealDomain('supplier')
  const { data: groups = [] } = useSupplierGroups()
  const update = useUpdateSupplier()
  const deactivate = useDeactivateSupplier()
  const activate = useActivateSupplier()
  const remove = useDeleteSupplier()
  const [pending, setPending] = useState<Pending>(null)
  const [busy, setBusy] = useState(false)

  /** Chế độ BE: toast "Thành công X, lỗi Y" + tối đa 3 lỗi đầu (mã NCC — thông báo BE). */
  const reportBe = (verb: string, ok: number, errors: string[]) => {
    if (errors.length === 0) return toast.success(`Đã ${verb} ${ok} nhà cung cấp`)
    const shown = errors.slice(0, 3).join('\n') + (errors.length > 3 ? `\n… và ${errors.length - 3} lỗi khác` : '')
    toast.warning(`Thành công ${ok}, lỗi ${errors.length}`, { description: shown })
  }

  /** Chạy từng NCC; lỗi một NCC không dừng các NCC còn lại. */
  const runEach = async (items: SupplierListItem[], action: (s: SupplierListItem) => Promise<unknown>, verb: string) => {
    setBusy(true)
    let ok = 0
    const errors: string[] = []
    for (const s of items) {
      try {
        await action(s)
        ok++
      } catch (e) {
        errors.push(`${s.code} — ${getApiError(e)?.message ?? 'Đã có lỗi xảy ra!'}`)
      }
    }
    setBusy(false)
    if (beMode) reportBe(verb, ok, errors)
    else if (ok === items.length) toast.success(`Đã ${verb} ${ok}/${items.length} nhà cung cấp`)
    else toast.warning(`Đã ${verb} ${ok}/${items.length} nhà cung cấp — ${items.length - ok} không thành công`)
    onDone()
  }

  const changeGroup = (groupId: string | null) =>
    runEach(selected, (s) => update.mutateAsync({ id: s.id, input: { ...toInput(s), groupId } }), 'đổi nhóm')

  // Chỉ gọi cho NCC chưa ở trạng thái đích.
  const targets = (kind: 'deactivate' | 'activate') => selected.filter((s) => (kind === 'deactivate' ? s.isActive : !s.isActive))
  const confirmStatus = async () => {
    if (!pending) return
    const kind = pending
    setPending(null)
    // Xoá hàng loạt (KiotViet): NCC đã có phiếu nhập / chứng từ công nợ bị server chặn (409) → báo số không xoá được.
    if (kind === 'delete') {
      setBusy(true)
      let ok = 0
      const errors: string[] = []
      for (const s of selected) {
        try {
          await remove.mutateAsync(s.id)
          ok++
        } catch (e) {
          errors.push(`${s.code} — ${getApiError(e)?.message ?? 'Đã có lỗi xảy ra!'}`)
        }
      }
      setBusy(false)
      if (beMode) {
        reportBe('xóa', ok, errors)
        onDone()
        return
      }
      const blocked = selected.length - ok
      if (blocked === 0) toast.success(`Đã xóa ${ok}/${selected.length} nhà cung cấp`)
      else toast.warning(`Đã xóa ${ok}/${selected.length} — ${blocked} nhà cung cấp đã có giao dịch, chỉ có thể ngừng hoạt động`)
      onDone()
      return
    }
    const items = targets(kind)
    const fn = kind === 'deactivate' ? deactivate : activate
    await runEach(items, (s) => fn.mutateAsync(s.id), kind === 'deactivate' ? 'ngừng hoạt động' : 'cho phép hoạt động')
  }

  return (
    <div className='bg-primary/10 text-primary flex h-8 items-center gap-1 rounded-md ps-3 pe-1 text-sm font-medium'>
      <span className='me-1'>Đã chọn {selected.length} nhà cung cấp</span>
      <Button variant='ghost' size='sm' className='h-6 px-2' onClick={() => downloadSuppliersCsv(selected, canSeeDebt)}>
        <FileDown className='size-3.5' /> Xuất file
      </Button>
      {canUpdate && beMode && (
        // BE chưa có nhóm NCC → khoá, không gửi gì lên.
        <Button variant='ghost' size='sm' className='h-6 px-2' disabled title='BE chưa có trường này — giá trị minh hoạ'>
          <Tags className='size-3.5' /> <BeMissing>Đổi nhóm</BeMissing>
        </Button>
      )}
      {canUpdate && !beMode && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='sm' className='h-6 px-2' disabled={busy}><Tags className='size-3.5' /> Đổi nhóm</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='start'>
            <DropdownMenuItem onClick={() => changeGroup(null)}>Chưa có nhóm</DropdownMenuItem>
            {groups.map((g) => <DropdownMenuItem key={g.id} onClick={() => changeGroup(g.id)}>{g.name}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {canDelete && targets('deactivate').length > 0 && (
        <Button variant='ghost' size='sm' className='h-6 px-2' disabled={busy} onClick={() => setPending('deactivate')}>
          <Lock className='size-3.5' /> Ngừng hoạt động
        </Button>
      )}
      {canDelete && targets('activate').length > 0 && (
        <Button variant='ghost' size='sm' className='h-6 px-2' disabled={busy} onClick={() => setPending('activate')}>
          <Unlock className='size-3.5' /> Cho phép hoạt động
        </Button>
      )}
      {canDelete && (
        <Button variant='ghost' size='sm' className='text-destructive h-6 px-2' disabled={busy} onClick={() => setPending('delete')}>
          <Trash2 className='size-3.5' /> Xóa
        </Button>
      )}
      <Button variant='ghost' size='icon' className='size-6' aria-label='Bỏ chọn' onClick={onDone}><X className='size-3.5' /></Button>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        destructive={pending === 'deactivate' || pending === 'delete'}
        title={pending === 'delete'
          ? `Xóa ${selected.length} nhà cung cấp?`
          : pending === 'deactivate'
            ? `Ngừng hoạt động ${targets('deactivate').length} nhà cung cấp?`
            : `Cho phép hoạt động ${targets('activate').length} nhà cung cấp?`}
        desc={pending === 'delete'
          ? 'Nhà cung cấp sẽ bị xóa khỏi danh mục. Nhà cung cấp đã có phiếu nhập hoặc chứng từ công nợ sẽ được bỏ qua (chỉ có thể ngừng hoạt động).'
          : pending === 'deactivate'
            ? 'Các nhà cung cấp này sẽ không còn trong ô chọn khi lập phiếu nhập mới. Có thể cho phép hoạt động lại sau.'
            : 'Các nhà cung cấp này sẽ chọn được lại khi lập phiếu nhập.'}
        confirmText={pending === 'delete' ? 'Xóa' : pending === 'deactivate' ? 'Ngừng hoạt động' : 'Cho phép hoạt động'}
        handleConfirm={confirmStatus}
      />
    </div>
  )
}
