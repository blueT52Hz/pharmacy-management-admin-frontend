import { useState, type ReactNode } from 'react'
import { Ban } from 'lucide-react'
import { toast } from 'sonner'
import { SUPPLIER_PAYMENT_METHOD_LABELS } from '@/api/contract'
import {
  useCancelDebtAdjustment, useCancelSupplierPayment, useSupplierAdjustment, useSupplierPayment,
} from '@/api/hooks/use-supplier-debt'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { Row } from '@/features/drugs/components/drug-detail-info-tab'
import { money } from './suppliers-columns'

const StatusBadge = ({ cancelled }: { cancelled: boolean }) =>
  cancelled ? <Badge variant='secondary' className='text-muted-foreground'>Đã huỷ</Badge>
    : <Badge variant='outline' className='border-emerald-600 text-emerald-600'>Hoàn thành</Badge>

/** Khung chung: tiêu đề + nội dung + nút Huỷ phiếu (hỏi lại). */
function DocDialog({ open, onClose, title, loading, error, cancellable, onCancel, cancelling, children }: {
  open: boolean
  onClose: () => void
  title: string
  loading: boolean
  /** Tải lỗi (vd. 403 không có quyền xem) — báo thay vì xoay mãi. */
  error: boolean
  cancellable: boolean
  onCancel: () => Promise<void>
  cancelling: boolean
  children: ReactNode
}) {
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className='sm:max-w-xl'>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>Chứng từ công nợ nhà cung cấp</DialogDescription>
          </DialogHeader>
          {error ? (
            <p className='text-destructive py-6 text-center text-sm'>Không xem được chứng từ này (không có quyền hoặc không còn tồn tại)</p>
          ) : loading ? <Skeleton className='h-40' /> : children}
          <DialogFooter className='gap-2'>
            {cancellable && (
              <Button variant='outline' className='text-destructive me-auto' onClick={() => setConfirm(true)}>
                <Ban className='size-4' /> Huỷ phiếu
              </Button>
            )}
            <Button variant='outline' onClick={onClose}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        destructive open={confirm} onOpenChange={setConfirm} isLoading={cancelling}
        title={`Huỷ ${title.charAt(0).toLowerCase()}${title.slice(1)}?`}
        desc='Phiếu không bị xoá mà chuyển "Đã huỷ" và không còn tính vào công nợ. Nợ nhà cung cấp sẽ tăng/giảm lại tương ứng.'
        confirmText='Huỷ phiếu'
        handleConfirm={async () => { await onCancel(); setConfirm(false) }}
      />
    </>
  )
}

const fail = (e: unknown) => toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')

export function SupplierPaymentDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: p, isLoading, isError } = useSupplierPayment(id)
  const cancel = useCancelSupplierPayment()
  const canWrite = useCan('supplier-debt:write')
  return (
    <DocDialog
      open={Boolean(id)} onClose={onClose} title={`Phiếu thanh toán ${p?.code ?? ''}`} loading={isLoading || !p} error={isError && !p}
      cancellable={canWrite && Boolean(p?.canCancel)} cancelling={cancel.isPending}
      onCancel={async () => {
        try { await cancel.mutateAsync(p!.id); toast.success(`Đã huỷ phiếu ${p!.code}`) } catch (e) { fail(e) }
      }}
    >
      {p && (
        <div className='space-y-3'>
          {p.partial && (
            <p className='bg-muted/50 text-muted-foreground rounded-md border px-3 py-2 text-sm'>
              Phiếu chi gồm cả phần của chi nhánh khác — chỉ hiện phần của chi nhánh bạn.
            </p>
          )}
          <dl>
            <Row label='Trạng thái'><StatusBadge cancelled={p.status === 'cancelled'} /></Row>
            <Row label='Thời gian'>{formatDocDateTime(p.paidAt)}</Row>
            <Row label='Nhà cung cấp'>{p.supplierName}</Row>
            <Row label='Phương thức'>{SUPPLIER_PAYMENT_METHOD_LABELS[p.method]}</Row>
            <Row label='Chi nhánh chi'>{p.branchName}</Row>
            <Row label='Người tạo'>{p.createdByName}</Row>
            <Row label='Ghi chú'>{p.note}</Row>
            <Row label='Tổng tiền'><span className='font-semibold'>{money(p.amount)}</span></Row>
          </dl>
          <table className='w-full rounded-md border text-sm'>
            <thead className='bg-muted/50 text-muted-foreground text-xs'>
              <tr className='[&>th]:px-3 [&>th]:py-2'><th className='text-start'>Phân bổ vào phiếu nhập</th><th className='text-end'>Tiền trả</th></tr>
            </thead>
            <tbody>
              {p.allocations.map((a) => (
                <tr key={a.receiptId} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                  <td>{a.receiptCode}</td><td className='text-end tabular-nums'>{money(a.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DocDialog>
  )
}

export function SupplierAdjustmentDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: d, isLoading, isError } = useSupplierAdjustment(id)
  const cancel = useCancelDebtAdjustment()
  // Mock: điều chỉnh là chứng từ toàn chuỗi → huỷ cần xem mọi chi nhánh. Chế độ BE: chỉ cần `supplier-debt:write`.
  const canDebtWrite = useCan('supplier-debt:write')
  const chainWide = useCanAccessAllBranches()
  const canWrite = canDebtWrite && (isRealDomain('goods-receipt') || chainWide)
  return (
    <DocDialog
      open={Boolean(id)} onClose={onClose} title={`Phiếu điều chỉnh ${d?.code ?? ''}`} loading={isLoading || !d} error={isError && !d}
      cancellable={canWrite && d?.status === 'completed'} cancelling={cancel.isPending}
      onCancel={async () => {
        try { await cancel.mutateAsync(d!.id); toast.success(`Đã huỷ phiếu ${d!.code}`) } catch (e) { fail(e) }
      }}
    >
      {d && (
        <dl>
          <Row label='Trạng thái'><StatusBadge cancelled={d.status === 'cancelled'} /></Row>
          <Row label='Ngày điều chỉnh'>{formatDocDateTime(d.adjustedAt)}</Row>
          <Row label='Nhà cung cấp'>{d.supplierName}</Row>
          <Row label='Nợ trước'>{money(d.debtBefore)}</Row>
          <Row label='Nợ sau điều chỉnh'>{money(d.debtAfter)}</Row>
          <Row label='Chênh lệch'>{d.delta > 0 ? '+' : ''}{money(d.delta)}</Row>
          <Row label='Mô tả'>{d.note}</Row>
          <Row label='Người tạo'>{d.createdByName}</Row>
        </dl>
      )}
    </DocDialog>
  )
}
