import { useState } from 'react'
import type { StockBatchRow } from '@/api/contract'
import { useInTransitStock } from '@/api/hooks/use-stock'
import { isRealDomain } from '@/api/real-domains'
import { expiryStatus } from '@/lib/expiry'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { InTransitDialog } from './in-transit-dialog'
import { useStockFilters, type StockFilters } from './stock-filters-context'

type Direction = 'incoming' | 'outgoing'

type Item = {
  label: string
  value: number
  /** Tô đỏ (hết hạn, cận hạn, khoá) hoặc xanh (đang chuyển) khi > 0. */
  tone?: 'danger' | 'info'
  onClick?: () => void
  /** Ô đang là bộ lọc hiện tại → tô nền. */
  active?: boolean
  title?: string
}

const BLOCKED: StockFilters['batchStatus'] = ['QUARANTINE', 'RECALLED']
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

/**
 * Dải số gọn trên bảng Theo lô, tính trên cả chi nhánh (không theo bộ lọc). Bấm Hết hạn / Cận hạn / Khoá
 * để lọc nhanh bảng (bấm lại bỏ lọc); bấm Đang chuyển mở danh sách hàng đi đường.
 *
 * Hai ô "đang chuyển" là hàng đã trừ kho gửi nhưng chưa cộng kho nhận — không thuộc kho nào. Không hiện thì
 * thủ kho không biết sắp nhận gì và tổng tồn nhìn như bị hụt. Dòng 0 tồn ("Gồm lô đã hết hàng") không đếm.
 */
export function StockStats({ rows }: { rows: StockBatchRow[] }) {
  const { filters, beMode, patch } = useStockFilters()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: inTransit = [] } = useInTransitStock(branchId)
  const [dialog, setDialog] = useState<Direction | null>(null)

  const live = rows.filter((r) => r.qtyOnHand > 0)
  const blocked = live.filter((r) => r.be && r.be.status !== 'AVAILABLE').length
  const statuses = live.map((r) => expiryStatus(r.lot.expDate))
  const expired = statuses.filter((s) => s === 'expired').length
  // 'critical' = còn 1-30 ngày; lô đã hết hạn đếm riêng.
  const critical = statuses.filter((s) => s === 'critical').length
  const qtyOf = (d: Direction) => inTransit.filter((r) => r.direction === d).reduce((sum, r) => sum + r.qtyInBase, 0)
  // Hai ô đang chuyển chỉ là phiếu mock khi `stock-transfer` chưa thật.
  const transitTitle = beMode && !isRealDomain('stock-transfer') ? 'Từ phiếu chuyển kho mock — đợt 6' : undefined

  const expiryItem = (label: string, value: number, s: 'expired' | 'critical'): Item => {
    const active = same(filters.expiry, [s])
    return { label, value, tone: 'danger', active, onClick: () => patch({ expiry: active ? [] : [s] }) }
  }
  const blockedActive = same(filters.batchStatus, BLOCKED)
  const items: Item[] = [
    { label: 'lô đang có tồn', value: live.length },
    expiryItem('đã hết hạn', expired, 'expired'),
    expiryItem('cận hạn dưới 30 ngày', critical, 'critical'),
    ...(beMode
      ? [{
          label: 'bị khoá/thu hồi',
          value: blocked,
          tone: 'danger' as const,
          active: blockedActive,
          onClick: () => patch({ batchStatus: blockedActive ? [] : BLOCKED }),
        }]
      : []),
    { label: 'đang chuyển đến', value: qtyOf('incoming'), tone: 'info', onClick: () => setDialog('incoming'), title: transitTitle },
    { label: 'đang chuyển đi', value: qtyOf('outgoing'), tone: 'info', onClick: () => setDialog('outgoing'), title: transitTitle },
  ]

  return (
    <>
      <div className='text-muted-foreground flex flex-wrap items-center gap-x-1 gap-y-1 text-sm'>
        {items.map((it, i) => {
          const body = (
            <>
              <span
                className={cn(
                  'text-foreground font-semibold tabular-nums',
                  it.value > 0 && it.tone === 'danger' && 'text-destructive',
                  it.value > 0 && it.tone === 'info' && 'text-blue-600 dark:text-blue-400'
                )}
              >
                {it.value.toLocaleString('vi-VN')}
              </span>{' '}
              {it.label}
            </>
          )
          return (
            <span key={it.label} className='flex items-center gap-1'>
              {i > 0 && <span aria-hidden>·</span>}
              {it.onClick ? (
                <button
                  type='button'
                  title={it.title}
                  aria-pressed={it.active}
                  onClick={it.onClick}
                  className={cn('hover:bg-muted rounded px-1.5 py-0.5 transition-colors', it.active && 'bg-primary/10 text-primary')}
                >
                  {body}
                </button>
              ) : (
                <span className='px-1.5 py-0.5'>{body}</span>
              )}
            </span>
          )
        })}
      </div>

      {dialog && (
        <InTransitDialog
          open
          onOpenChange={(v) => !v && setDialog(null)}
          direction={dialog}
          rows={inTransit.filter((r) => r.direction === dialog)}
        />
      )}
    </>
  )
}
