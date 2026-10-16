import { useState } from 'react'
import { toast } from 'sonner'
import type { CustomerListItem } from '@/api/contract'
import { useActivateCustomer, useDeactivateCustomer, useDeleteCustomer } from '@/api/hooks/use-customers'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Pending = { kind: 'delete' | 'deactivate'; customer: CustomerListItem } | null
const fail = (e: unknown) => toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')

/** Xoá / Ngừng hoạt động (hỏi lại) và Cho phép hoạt động (làm ngay). */
export function useCustomerStatusActions() {
  const del = useDeleteCustomer()
  const deactivate = useDeactivateCustomer()
  const activate = useActivateCustomer()
  const [pending, setPending] = useState<Pending>(null)

  const run = async () => {
    if (!pending) return
    const { kind, customer: c } = pending
    try {
      if (kind === 'delete') {
        await del.mutateAsync(c.id)
        toast.success(`Đã xoá khách hàng ${c.name}`)
      } else {
        await deactivate.mutateAsync(c.id)
        toast.success(`Đã ngừng hoạt động ${c.name}`)
      }
    } catch (e) {
      // CUSTOMER_IN_USE: "Khách hàng đã có hoá đơn, chỉ có thể ngừng hoạt động".
      fail(e)
    }
    setPending(null)
  }

  const activateNow = async (c: CustomerListItem) => {
    try {
      await activate.mutateAsync(c.id)
      toast.success(`Đã cho phép hoạt động ${c.name}`)
    } catch (e) {
      fail(e)
    }
  }

  const isDelete = pending?.kind === 'delete'
  const dialog = (
    <ConfirmDialog
      destructive={isDelete}
      open={pending !== null}
      onOpenChange={(o) => !o && setPending(null)}
      isLoading={del.isPending || deactivate.isPending}
      title={isDelete ? `Xoá khách hàng ${pending?.customer.name ?? ''}?` : `Ngừng hoạt động ${pending?.customer.name ?? ''}?`}
      desc={isDelete
        ? 'Khách hàng sẽ bị xoá khỏi danh mục cùng các địa chỉ nhận hàng. Chỉ xoá được khi chưa có hoá đơn nào.'
        : 'Khách hàng sẽ không còn trong ô chọn khi bán hàng. Hoá đơn cũ vẫn giữ tên. Có thể cho phép hoạt động lại sau.'}
      confirmText={isDelete ? 'Xoá' : 'Ngừng hoạt động'}
      handleConfirm={run}
    />
  )

  return {
    requestDelete: (c: CustomerListItem) => setPending({ kind: 'delete', customer: c }),
    requestDeactivate: (c: CustomerListItem) => setPending({ kind: 'deactivate', customer: c }),
    activateNow,
    activating: activate.isPending,
    dialog,
  }
}
