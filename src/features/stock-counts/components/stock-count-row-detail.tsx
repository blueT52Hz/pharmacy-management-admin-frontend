import { useState, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Ban, ExternalLink, FileDown } from 'lucide-react'
import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import { useCancelStockCount, useStockCount } from '@/api/hooks/use-stock-counts'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { canCount } from '@/lib/stock-count-permissions'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { StockCountStatusBadge } from './stock-count-status-badge'
import { diffClass, formatDiff, lineDiff } from './stock-count-stats'
import { downloadStockCountDetailsCsv } from './stock-counts-export'
import { formatCountDateTime } from './stock-counts-columns'

const num = (n: number) => Math.round(n).toLocaleString('vi-VN')

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[7rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='min-w-0 font-medium'>{children}</span>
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

  if (isLoading || !c) return <Skeleton className='m-3 h-40' />
  const rows = byDrug(c)
  const mayCancel = c.status === 'draft' && !!session && canCount(session, c)

  return (
    <div className='bg-background space-y-4 border-s-2 border-primary p-4'>
      <div className='grid gap-x-8 gap-y-2 md:grid-cols-3'>
        <Info label='Mã kiểm kho'>{c.code}</Info>
        <Info label='Thời gian'>{formatCountDateTime(c.countDate)}</Info>
        <Info label='Trạng thái'><StockCountStatusBadge status={c.status} /></Info>
        <Info label='Người tạo'>{c.createdByName}</Info>
        <Info label='Ngày cân bằng'>{formatCountDateTime(c.completedAt)}</Info>
        <Info label='Người cân bằng'>{c.completedByName ?? '—'}</Info>
      </div>

      <div className='max-h-72 overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground sticky top-0 text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold'>
              <th className='text-start'>Mã hàng</th>
              <th className='text-start'>Tên hàng</th>
              <th className='text-end'>Tồn kho</th>
              <th className='text-end'>Thực tế</th>
              <th className='text-end'>SL lệch</th>
              <th className='text-end'>Giá trị lệch</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td className='text-primary'>{r.code}</td>
                <td>{r.name}</td>
                <td className='text-end tabular-nums'>{num(r.system)}</td>
                <td className='text-end tabular-nums'>{r.counted === null ? '—' : num(r.counted)}</td>
                <td className={cn('text-end tabular-nums', diffClass(r.diff))}>{formatDiff(r.diff)}</td>
                <td className={cn('text-end tabular-nums', diffClass(r.value))}>{r.diff === null ? '—' : num(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className='grid gap-1 text-sm sm:ms-auto sm:w-80'>
        <Info label='Tổng thực tế'>{num(c.totalCounted)}</Info>
        <Info label='Tổng lệch tăng'>{num(c.diffUp)} · {num(c.diffUpValue)}</Info>
        <Info label='Tổng lệch giảm'>{num(c.diffDown)} · {num(c.diffDownValue)}</Info>
        <Info label='Tổng chênh lệch'>{formatDiff(c.totalDiff)} · {num(c.totalDiffValue)}</Info>
      </div>
      {c.note && <p className='text-muted-foreground text-sm italic'>Ghi chú: {c.note}</p>}

      <div className='flex flex-wrap justify-end gap-2'>
        {mayCancel && (
          <Button variant='outline' size='sm' className='text-destructive' onClick={() => setConfirm(true)}>
            <Ban className='size-4' /> Hủy
          </Button>
        )}
        <Button variant='outline' size='sm' onClick={() => downloadStockCountDetailsCsv([c])}>
          <FileDown className='size-4' /> Xuất file
        </Button>
        <Button size='sm' onClick={() => navigate({ to: '/stock-counts/$id', params: { id: c.id } })}>
          <ExternalLink className='size-4' /> Mở phiếu
        </Button>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        destructive
        title={`Hủy phiếu ${c.code}?`}
        desc='Phiếu đã hủy không sửa và không cân bằng kho được nữa.'
        confirmText='Hủy phiếu'
        cancelBtnText='Không'
        isLoading={cancel.isPending}
        handleConfirm={async () => {
          try {
            await cancel.mutateAsync(c.id)
            toast.success(`Đã hủy phiếu ${c.code}`)
            setConfirm(false)
          } catch (error) {
            toast.error(getApiError(error)?.message ?? 'Hủy phiếu thất bại')
          }
        }}
      />
    </div>
  )
}
