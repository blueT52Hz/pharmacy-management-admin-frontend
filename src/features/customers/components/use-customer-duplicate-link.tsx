import { useState } from 'react'
import { toast } from 'sonner'
import type { CreateCustomerInput, Customer } from '@/api/contract'
import { useLinkCustomerBranch } from '@/api/hooks/use-customers'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Existing = { id: string; name: string }

/** Khách đã giữ SĐT (409 CUSTOMER_PHONE_EXISTS): BE trả `details { id, code, name, isDeleted }`. */
export function existingCustomerOf(details: unknown): Existing | null {
  const d = details as { id?: unknown; name?: unknown; isDeleted?: unknown } | null | undefined
  if (!d || typeof d.id !== 'string' || typeof d.name !== 'string' || d.isDeleted === true) return null
  return { id: d.id, name: d.name }
}

/**
 * Luồng "Khách đã có trong hệ thống: <tên>. Thêm vào chi nhánh này?": `ask` mở hộp xác nhận, đồng ý thì
 * `POST /customer/:id/link-branch` rồi lưu nhóm + ghi chú đã nhập trong form (bước lỗi riêng: khách vẫn được thêm,
 * chỉ cảnh báo chưa lưu nhóm/ghi chú). `onLinked` chạy sau khi liên kết xong.
 */
export function useCustomerDuplicateLink(onLinked: (customer: Customer) => void) {
  const link = useLinkCustomerBranch()
  const [pending, setPending] = useState<(Existing & { input: CreateCustomerInput }) | null>(null)

  const confirm = async () => {
    if (!pending) return
    const target = pending
    setPending(null)
    try {
      const linked = await link.mutateAsync({ id: target.id, input: target.input })
      if (linked.profileFailed) toast.warning('Đã thêm khách nhưng chưa lưu nhóm/ghi chú, hãy mở sửa khách để nhập lại')
      else toast.success(`Đã thêm khách ${linked.name} vào chi nhánh này`)
      onLinked(linked)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Không thêm được khách vào chi nhánh')
    }
  }

  const dialog = (
    <ConfirmDialog
      open={pending !== null}
      onOpenChange={(o) => !o && setPending(null)}
      title='Khách đã có trong hệ thống'
      desc={`Khách đã có trong hệ thống: ${pending?.name ?? ''}. Thêm vào chi nhánh này?`}
      confirmText='Thêm vào chi nhánh'
      handleConfirm={confirm}
    />
  )
  return { ask: (existing: Existing, input: CreateCustomerInput) => setPending({ ...existing, input }), dialog }
}
