import { useState } from 'react'
import { toast } from 'sonner'
import type { SupplierListItem } from '@/api/contract'
import { useActivateSupplier, useDeactivateSupplier, useDeleteSupplier } from '@/api/hooks/use-suppliers'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Pending = { kind: 'delete' | 'deactivate'; supplier: SupplierListItem } | null
const fail = (e: unknown) => toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')

/** Xoá / Ngừng hoạt động (hỏi lại) và Cho phép hoạt động (làm ngay). */
export function useSupplierStatusActions() {
  const del = useDeleteSupplier()
  const deactivate = useDeactivateSupplier()
  const activate = useActivateSupplier()
  const [pending, setPending] = useState<Pending>(null)
  // NCC xoá không được vì đã có chứng từ (chế độ BE) → gợi ý ngừng hoạt động.
  const [blocked, setBlocked] = useState<SupplierListItem | null>(null)
  // Message BE (N3: nêu rõ phiếu nhập / điều chỉnh nợ / phiếu chi) — hiện nguyên văn trong hộp thoại.
  const [blockedReason, setBlockedReason] = useState<string | null>(null)

  const run = async () => {
    if (!pending) return
    const { kind, supplier: s } = pending
    try {
      if (kind === 'delete') {
        await del.mutateAsync(s.id)
        toast.success(`Đã xoá nhà cung cấp ${s.name}`)
      } else {
        await deactivate.mutateAsync(s.id)
        toast.success(`Đã ngừng hoạt động ${s.name}`)
      }
    } catch (e) {
      // Chế độ BE: 1602 (INVALID_REFERENCE) / SUPPLIER_IN_USE = đã có chứng từ → hộp "chỉ có thể ngừng hoạt động".
      const code = getApiError(e)?.code
      if (kind === 'delete' && isRealDomain('supplier') && (code === 'INVALID_REFERENCE' || code === 'SUPPLIER_IN_USE')) {
        setPending(null)
        setBlockedReason(getApiError(e)?.message?.replace(/\s*$/, '') ?? null)
        setBlocked(s)
        return
      }
      fail(e)
    }
    setPending(null)
  }

  const deactivateBlocked = async () => {
    if (!blocked) return
    try {
      await deactivate.mutateAsync(blocked.id)
      toast.success(`Đã ngừng hoạt động ${blocked.name}`)
    } catch (e) {
      fail(e)
    }
    setBlocked(null)
  }

  const activateNow = async (s: SupplierListItem) => {
    try {
      await activate.mutateAsync(s.id)
      toast.success(`Đã cho phép hoạt động ${s.name}`)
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
      title={isDelete ? `Xoá nhà cung cấp ${pending?.supplier.name ?? ''}?` : `Ngừng hoạt động ${pending?.supplier.name ?? ''}?`}
      desc={isDelete
        ? 'Nhà cung cấp sẽ bị xoá khỏi danh mục. Chỉ xoá được khi chưa có phiếu nhập nào.'
        : 'Nhà cung cấp sẽ không còn trong ô chọn khi lập phiếu nhập mới. Có thể cho phép hoạt động lại sau.'}
      confirmText={isDelete ? 'Xoá' : 'Ngừng hoạt động'}
      handleConfirm={run}
    />
  )
  const blockedDialog = (
    <ConfirmDialog
      open={blocked !== null}
      onOpenChange={(o) => !o && setBlocked(null)}
      isLoading={deactivate.isPending}
      title={`Không xoá được ${blocked?.name ?? ''}`}
      desc={`${blockedReason ?? 'Nhà cung cấp đã có phiếu nhập hoặc chứng từ kho nên chỉ có thể ngừng hoạt động.'} Ngừng hoạt động ngay?`}
      confirmText='Ngừng hoạt động'
      handleConfirm={deactivateBlocked}
    />
  )

  return {
    requestDelete: (s: SupplierListItem) => setPending({ kind: 'delete', supplier: s }),
    requestDeactivate: (s: SupplierListItem) => setPending({ kind: 'deactivate', supplier: s }),
    activateNow,
    activating: activate.isPending,
    dialog: <>{dialog}{blockedDialog}</>,
  }
}
