import type { ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Ban, Copy, ExternalLink, FileDown } from 'lucide-react'
import { useDisposal } from '@/api/hooks/use-disposals'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useSession, useCanSeeCost } from '@/hooks/use-can'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { isExpired } from '@/lib/expiry'
import { formatIsoDate } from '@/lib/format-display'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { DisposalStatusBadge } from './disposal-status-badge'
import { money } from './disposals-columns'
import { downloadDisposalDetailsCsv } from './disposals-export'
import { cancelBlockedHint, canCancelDisposal, useCancelDisposalDialog } from './use-cancel-disposal'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[7rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='min-w-0 font-medium'>{children}</span>
    </div>
  )
}

/** Chi tiết phiếu mở ngay dưới dòng danh sách (KiotViet): thông tin, bảng hàng theo lô, thao tác. */
export function DisposalRowDetail({ id }: { id: string }) {
  const { data: d, isLoading } = useDisposal(id)
  const session = useSession()
  const canCreate = useCan('stock-adjustment:create')
  const navigate = useNavigate()
  const real = isRealDomain('disposal')
  const { request, dialog } = useCancelDisposalDialog()
  // Không có quyền xem giá nhập: BE trả unitCost = null (K8) → bỏ cột giá vốn / giá trị + xuất file.
  const seeCost = useCanSeeCost()
  if (isLoading || !d) return <Skeleton className='m-3 h-40' />

  return (
    // Nền xám nhạt + vạch xanh bên trái: tách khối chi tiết khỏi các dòng phiếu xung quanh.
    <div className='bg-muted/40 space-y-4 border-s-[3px] border-sky-500 px-5 py-4'>
      <div className='grid gap-x-8 gap-y-2 md:grid-cols-3'>
        <Info label='Mã phiếu'>{d.code}</Info>
        <Info label='Thời gian'>{formatDocDateTime(d.disposedAt)}</Info>
        <Info label='Trạng thái'><span className='inline-flex flex-wrap items-center gap-1.5'><DisposalStatusBadge status={d.status} /><DqgLockedBadge doc={d} /></span></Info>
        <Info label='Người xuất huỷ'>{d.issuerName || '-'}</Info>
        <Info label='Người tạo'>{d.createdByName}</Info>
        <Info label='Chi nhánh'>{d.branchName}</Info>
        {real && d.reason && <Info label='Lý do'>{d.reason}</Info>}
        {real && d.cancelReason && <Info label='Lý do huỷ'>{d.cancelReason}</Info>}
      </div>

      <div className='bg-background max-h-72 overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground sticky top-0 text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold'>
              <th className='text-start'>Mã hàng</th>
              <th className='text-start'>Tên hàng</th>
              <th className='text-start'>Lô · HSD</th>
              <th className='text-end'>SL huỷ</th>
              {seeCost && (
                <>
                <th className='text-end' title={real && d.status === 'draft' ? 'Tạm tính theo giá nhập lô; BE chốt khi xác nhận' : undefined}>
                  Giá vốn{real && d.status === 'draft' && ' (tạm tính)'}
                </th>
                <th className='text-end'>Giá trị huỷ</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {d.lines.map((l, i) => (
              <tr key={l.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td className='text-primary'>{l.drugCode}</td>
                <td>
                  {l.drugName}
                  {/* Ghi chú theo hàng: chỉ hiện ở lô đầu tiên của thuốc. */}
                  {d.itemNotes?.[l.drugId] && d.lines.findIndex((x) => x.drugId === l.drugId) === i && (
                    <p className='text-muted-foreground text-xs'>{d.itemNotes[l.drugId]}</p>
                  )}
                </td>
                <td>
                  {formatLotNumber(l.lotNumber)}
                  {!isNoExpiry(l.expDate) && ` · ${formatIsoDate(l.expDate)}`}
                  {isExpired(l.expDate) && !isNoExpiry(l.expDate) && <span className='text-destructive ms-1.5 text-xs font-medium'>Hết hạn</span>}
                </td>
                <td className='text-end tabular-nums'>{money(l.qty)}</td>
                {seeCost && (
                  <>
                    <td className='text-end tabular-nums'>{money(l.displayCost)}</td>
                    <td className='text-end tabular-nums'>{money(l.qty * l.displayCost)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        <p className='text-muted-foreground me-auto min-w-0 truncate text-sm'>
          {seeCost && <>Tổng giá trị huỷ: <span className='text-foreground font-semibold tabular-nums'>{money(d.totalValue)}</span></>}
          {d.note && <>{seeCost && ' · '}Ghi chú: <span className='text-foreground'>{d.note}</span></>}
        </p>
        {canCancelDisposal(session, d) && (
          <Button variant='outline' size='sm' className='text-destructive' onClick={() => request(d)}>
            <Ban className='size-4' /> Huỷ
          </Button>
        )}
        {real && d.status === 'completed' && (
          // BE: phiếu đã xác nhận không huỷ được (1701).
          <Button variant='outline' size='sm' disabled title={cancelBlockedHint(d)}>
            <Ban className='size-4' /> Huỷ
          </Button>
        )}
        {canCreate && (
          <Button variant='outline' size='sm' onClick={() => navigate({ to: '/disposals/new', search: { copyFrom: d.id } })}>
            <Copy className='size-4' /> Sao chép
          </Button>
        )}
        {seeCost && (
          <Button variant='outline' size='sm' onClick={() => downloadDisposalDetailsCsv([d])}>
            <FileDown className='size-4' /> Xuất file
          </Button>
        )}
        <Button size='sm' onClick={() => navigate({ to: '/disposals/$id', params: { id: d.id } })}>
          <ExternalLink className='size-4' /> Mở phiếu
        </Button>
      </div>
      {dialog}
    </div>
  )
}
