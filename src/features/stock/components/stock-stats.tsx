import { useState } from 'react'
import type { StockRow } from '@/api/contract'
import { useInTransitStock } from '@/api/hooks/use-stock'
import { expiryStatus } from '@/lib/expiry'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { Card, CardContent } from '@/components/ui/card'
import { InTransitDialog } from './in-transit-dialog'

type Direction = 'incoming' | 'outgoing'

/**
 * Thống kê trên cả chi nhánh (không theo bộ lọc): đây là thứ thủ kho
 * muốn thấy đầu tiên khi mở màn hình tồn kho.
 *
 * Hai ô "đang chuyển" là hàng đã trừ kho gửi nhưng chưa cộng kho nhận — nó không
 * thuộc kho nào. Không hiện thì thủ kho không biết sắp nhận gì và tổng tồn nhìn như bị hụt.
 */
export function StockStats({ rows }: { rows: StockRow[] }) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: inTransit = [] } = useInTransitStock(branchId)
  const [dialog, setDialog] = useState<Direction | null>(null)

  const statuses = rows.map((r) => expiryStatus(r.lot.expDate))
  const expired = statuses.filter((s) => s === 'expired').length
  // 'critical' = còn 1-30 ngày; lô đã hết hạn đếm riêng ở ô bên cạnh.
  const critical = statuses.filter((s) => s === 'critical').length

  const rowsOf = (d: Direction) => inTransit.filter((r) => r.direction === d)
  const qtyOf = (d: Direction) => rowsOf(d).reduce((sum, r) => sum + r.qtyInBase, 0)

  const items: {
    label: string
    value: number
    tone: string
    onClick?: () => void
  }[] = [
    { label: 'Tổng số lô đang có tồn', value: rows.length, tone: '' },
    {
      label: 'Lô đã hết hạn',
      value: expired,
      tone: expired > 0 ? 'text-destructive' : '',
    },
    {
      label: 'Lô cận hạn dưới 30 ngày',
      value: critical,
      tone: critical > 0 ? 'text-destructive' : '',
    },
    {
      label: 'Đang chuyển đến',
      value: qtyOf('incoming'),
      tone: qtyOf('incoming') > 0 ? 'text-blue-600 dark:text-blue-400' : '',
      onClick: () => setDialog('incoming'),
    },
    {
      label: 'Đang chuyển đi',
      value: qtyOf('outgoing'),
      tone: qtyOf('outgoing') > 0 ? 'text-blue-600 dark:text-blue-400' : '',
      onClick: () => setDialog('outgoing'),
    },
  ]

  return (
    <>
      <div className='grid gap-3 sm:grid-cols-3 lg:grid-cols-5'>
        {items.map((it) => {
          const card = (
            <Card className={cn('py-3', it.onClick && 'hover:bg-muted/50 transition-colors')}>
              <CardContent className='px-4 text-start'>
                <div className='text-muted-foreground text-sm'>{it.label}</div>
                <div className={`text-2xl font-bold ${it.tone}`}>
                  {it.value.toLocaleString('vi-VN')}
                </div>
              </CardContent>
            </Card>
          )
          return it.onClick ? (
            <button
              key={it.label}
              type='button'
              className='text-start'
              onClick={it.onClick}
              aria-label={`${it.label}: xem chi tiết`}
            >
              {card}
            </button>
          ) : (
            <div key={it.label}>{card}</div>
          )
        })}
      </div>

      {dialog && (
        <InTransitDialog
          open
          onOpenChange={(v) => !v && setDialog(null)}
          direction={dialog}
          rows={rowsOf(dialog)}
        />
      )}
    </>
  )
}
