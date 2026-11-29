import { useState } from 'react'
import { toast } from 'sonner'
import type { UpdateStoreSettingsInput } from '@/api/contract'
import { getApiError } from '@/lib/get-api-error'
import { Switch } from '@/components/ui/switch'
import { ConfirmDialog } from '@/components/confirm-dialog'

/** "Quản lý khách hàng theo chi nhánh" — gạt công tắc hỏi xác nhận (modal app) rồi mới lưu. */
export function CustomerByBranchCard({ value, disabled, update }: {
  value: boolean
  disabled: boolean
  update: (input: UpdateStoreSettingsInput) => Promise<unknown>
}) {
  const [pending, setPending] = useState<boolean | null>(null)

  const confirm = async () => {
    if (pending === null) return
    const next = pending
    setPending(null)
    try {
      await update({ customerByBranch: next })
      toast.success(next ? 'Đã bật quản lý khách hàng theo chi nhánh' : 'Đã tắt quản lý khách hàng theo chi nhánh')
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Lưu thiết lập thất bại')
    }
  }

  return (
    <div data-tour='settings-customers-by-branch' className='flex items-start justify-between gap-6 rounded-lg border p-4'>
      <div className='space-y-1'>
        <label htmlFor='customer-by-branch' className='text-sm font-medium'>Quản lý khách hàng theo chi nhánh</label>
        <p className='text-muted-foreground text-sm'>
          Quản lý danh sách khách hàng theo từng chi nhánh thay vì trên toàn hệ thống.
        </p>
        <p className='text-muted-foreground text-xs'>
          Bật: mỗi khách hàng thuộc chi nhánh đã tạo ra họ; bán hàng chỉ tìm được khách hàng của chi nhánh đang làm việc.
        </p>
      </div>
      <Switch id='customer-by-branch' checked={value} disabled={disabled} onCheckedChange={setPending} />
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending ? 'Bật quản lý khách hàng theo chi nhánh?' : 'Tắt quản lý khách hàng theo chi nhánh?'}
        desc={pending
          ? 'Khách hàng hiện có sẽ thuộc chi nhánh đã tạo ra họ. Khi bán hàng chỉ tìm được khách hàng của chi nhánh đang làm việc.'
          : 'Danh sách khách hàng sẽ dùng chung toàn hệ thống.'}
        confirmText={pending ? 'Bật' : 'Tắt'}
        handleConfirm={confirm}
      />
    </div>
  )
}
