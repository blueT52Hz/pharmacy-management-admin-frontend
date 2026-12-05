import { useState, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Ban, ExternalLink, FileDown } from 'lucide-react'
import { toast } from 'sonner'
import { isDqgLocked, type StockCountDetail } from '@/api/contract'
import { useCancelStockCount, useStockCount } from '@/api/hooks/use-stock-counts'
import { useSession, useCanSeeCost } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { can } from '@/lib/authz'
import { canCount } from '@/lib/stock-count-permissions'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'
import { isRealDomain } from '@/api/real-domains'
import { StockCountStatusBadge } from './stock-count-status-badge'
import { diffClass, formatDiff, lineDiff } from './stock-count-stats'
import { downloadStockCountDetailsCsv } from './stock-counts-export'
import { formatCountDateTime } from './stock-counts-columns'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

const num = (n: number) => Math.round(n).toLocaleString('vi-VN')

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[7rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='min-w-0 font-medium'>{children}</span>
    </div>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'up' | 'down' }) {
  return (
    <div className='bg-background rounded-md border px-3 py-2'>
      <p className='text-muted-foreground text-xs'>{label}</p>
      <p
        className={cn(
          'text-lg font-semibold tabular-nums',
          tone === 'up' && 'text-emerald-600 dark:text-emerald-400',
          tone === 'down' && 'text-destructive'
        )}
      >
        {value}
      </p>
      {sub && <p className='text-muted-foreground text-xs tabular-nums'>{sub}</p>}
    </div>
  )
}

/** Gom dòng lô theo thuốc cho bảng thu gọn. */
function byDrug(c: StockCountDetail) {
  const m = new Map<string, { code: string; name: string; system: number; counted: number | null; diff: number | null; value: number }>()
  for (const l of c.lines) {
    const g = m.get(l.drugId) ?? { code: l.drugCode, name: l.drugName, system: 0, counted: null, diff: null, value: 0 }
    g.system += l.systemQty
    const d = lineDiff(l)
    if (l.countedQty !== null) g.counted = (g.counted ?? 0) + l.countedQty
    if (d !== null) {
      g.diff = (g.diff ?? 0) + d
      g.value += d * l.unitCost
    }
    m.set(l.drugId, g)
  }
  return [...m.values()]
}

/** Chi tiết phiếu mở ngay dưới dòng danh sách (KiotViet): thông tin, bảng hàng thu gọn, thao tác. */
export function StockCountRowDetail({ id }: { id: string }) {
  const { data: c, isLoading } = useStockCount(id)
  const session = useSession()
  const navigate = useNavigate()
  const cancel = useCancelStockCount()
  const [confirm, setConfirm] = useState(false)
  const be = isRealDomain('stock-count')
  // Không có quyền xem giá nhập: BE trả unitCost = null (K8) → bỏ giá trị lệch + xuất file.
  const seeCost = useCanSeeCost()

  if (isLoading || !c) return <Skeleton className='m-3 h-40' />
  const rows = byDrug(c)
  const mayCancel = c.status === 'draft' && !isDqgLocked(c) && !!session && canCount(session, c) && (!be || can(session, 'stock-adjustment:cancel'))

  return (
    // Nền xám nhạt + vạch xanh bên trái: tách khối chi tiết khỏi các dòng phiếu xung quanh.
    <div className='bg-muted/40 space-y-4 border-s-[3px] border-sky-500 px-5 py-4'>
      <div className='grid gap-x-8 gap-y-2 md:grid-cols-3'>
        <Info label='Mã kiểm kho'>{c.code}</Info>
        <Info label={be ? 'Ngày lập phiếu' : 'Thời gian'}>{formatCountDateTime(c.countDate)}</Info>
        <Info label='Trạng thái'><span className='inline-flex flex-wrap items-center gap-1.5'><StockCountStatusBadge status={c.status} /><DqgLockedBadge doc={c} /></span></Info>
        <Info label='Người tạo'>{c.createdByName}</Info>
        <Info label='Ngày cân bằng'>{formatCountDateTime(c.completedAt)}</Info>
        <Info label='Người cân bằng'>{c.completedByName ?? '-'}</Info>
        {c.reason && <Info label='Lý do'>{c.reason}</Info>}
        {c.status === 'cancelled' && (
          <>
            <Info label='Người huỷ'>{c.cancelledByName ?? '-'}</Info>
            <Info label='Lý do huỷ'>{c.cancelReason ?? '-'}</Info>
          </>
        )}
      </div>

      <div className='bg-background max-h-72 overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground sticky top-0 text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold'>
              <th className='text-start'>Mã hàng</th>
              <th className='text-start'>Tên hàng</th>
              <th className='text-end'>Tồn kho</th>
              <th className='text-end'>Thực tế</th>
              <th className='text-end'>SL lệch</th>
              {seeCost && <th className='text-end'>Giá trị lệch</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td className='text-primary'>{r.code}</td>
                <td>{r.name}</td>
                <td className='text-end tabular-nums'>{num(r.system)}</td>
                <td className='text-end tabular-nums'>{r.counted === null ? '-' : num(r.counted)}</td>
                <td className={cn('text-end tabular-nums', diffClass(r.diff))}>{formatDiff(r.diff)}</td>
                {seeCost && <td className={cn('text-end tabular-nums', diffClass(r.value))}>{r.diff === null ? '-' : num(r.value)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Dòng tổng: SL lớn, giá trị lệch nhỏ bên dưới — đọc được ngay, không cần giải mã "5 · 5.250". */}
      <div className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
        <Stat label='Tổng thực tế' value={num(c.totalCounted)} />
        <Stat label='Lệch tăng' value={num(c.diffUp)} sub={seeCost ? `${num(c.diffUpValue)} đ` : undefined} tone={c.diffUp > 0 ? 'up' : undefined} />
        <Stat label='Lệch giảm' value={num(c.diffDown)} sub={seeCost ? `${num(c.diffDownValue)} đ` : undefined} tone={c.diffDown > 0 ? 'down' : undefined} />
        <Stat
          label='Tổng chênh lệch'
          value={formatDiff(c.totalDiff)}
          sub={seeCost ? `${num(c.totalDiffValue)} đ` : undefined}
          tone={c.totalDiff > 0 ? 'up' : c.totalDiff < 0 ? 'down' : undefined}
        />
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        <p className='text-muted-foreground me-auto min-w-0 truncate text-sm'>
          {c.note ? <>Ghi chú: <span className='text-foreground'>{c.note}</span></> : 'Không có ghi chú'}
        </p>
        {mayCancel && (
          <Button variant='outline' size='sm' className='text-destructive' onClick={() => setConfirm(true)}>
            <Ban className='size-4' /> Huỷ
          </Button>
        )}
        {seeCost && (
          <Button variant='outline' size='sm' onClick={() => downloadStockCountDetailsCsv([c])}>
            <FileDown className='size-4' /> Xuất file
          </Button>
        )}
        <Button size='sm' onClick={() => navigate({ to: '/stock-counts/$id', params: { id: c.id } })}>
          <ExternalLink className='size-4' /> Mở phiếu
        </Button>
      </div>

      {be ? (
        // BE: chỉ huỷ được phiếu nháp, lý do bắt buộc (phiếu đã xác nhận không có nút huỷ).
        <DocCancelReasonDialog
          open={confirm}
          onOpenChange={setConfirm}
          title={`Huỷ phiếu ${c.code}?`}
          description='Phiếu đã huỷ không hoàn thành được nữa. Nhập lý do huỷ.'
          isLoading={cancel.isPending}
          onConfirm={async (reason) => {
            try {
              await cancel.mutateAsync({ id: c.id, reason })
              toast.success(`Đã huỷ phiếu ${c.code}`)
            } catch (error) {
              toast.error(getApiError(error)?.message ?? (error instanceof Error && error.message ? error.message : 'Huỷ phiếu thất bại'))
              throw error
            }
          }}
        />
      ) : (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          destructive
          title={`Huỷ phiếu ${c.code}?`}
          desc='Phiếu đã huỷ không sửa và không cân bằng kho được nữa.'
          confirmText='Huỷ phiếu'
          cancelBtnText='Không'
          isLoading={cancel.isPending}
          handleConfirm={async () => {
            try {
              await cancel.mutateAsync(c.id)
              toast.success(`Đã huỷ phiếu ${c.code}`)
              setConfirm(false)
            } catch (error) {
              toast.error(getApiError(error)?.message ?? 'Huỷ phiếu thất bại')
            }
          }}
        />
      )}
    </div>
  )
}
