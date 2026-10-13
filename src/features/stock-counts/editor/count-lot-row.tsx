import { formatLotNumber } from '@/lib/default-lot'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { TableCell, TableRow } from '@/components/ui/table'
import { diffClass, formatDiff } from '../components/stock-count-stats'
import type { LotDraft, LotView } from './count-editor-groups'
import { CountQtyInput } from './count-qty-input'

export const fmtNum = (n: number | null) => (n === null ? '—' : n.toLocaleString('vi-VN'))

/** Dòng lô (thụt dưới dòng thuốc) + hàng "Lý do lệch" khi lô lệch. */
export function CountLotRows({ lot, readOnly, onChange }: {
  lot: LotView
  readOnly: boolean
  onChange: (patch: Partial<LotDraft>) => void
}) {
  const { line, draft, diff } = lot
  const value = diff === null || line.unitCost === null ? null : diff * line.unitCost
  const needReason = diff !== null && diff !== 0
  return (
    <>
      <TableRow className='hover:bg-muted/30 border-0'>
        <TableCell />
        <TableCell />
        <TableCell colSpan={3} className='text-muted-foreground ps-8 text-sm'>
          Lô <span className='text-foreground font-medium'>{formatLotNumber(line.lotNumber)}</span>
          {line.expDate && <> · HSD {formatIsoDate(line.expDate)}</>}
        </TableCell>
        <TableCell className='text-end tabular-nums'>{fmtNum(line.systemQty)}</TableCell>
        <TableCell className='py-1 text-end'>
          {readOnly ? (
            <span className='font-medium tabular-nums'>{draft.counted === '' ? '—' : fmtNum(Number(draft.counted))}</span>
          ) : (
            <CountQtyInput lotId={line.lotId} value={draft.counted} onChange={(counted) => onChange({ counted })} />
          )}
        </TableCell>
        <TableCell className={cn('text-end tabular-nums', diffClass(diff))}>{formatDiff(diff)}</TableCell>
        <TableCell className={cn('text-end tabular-nums', diffClass(value))}>{fmtNum(value)}</TableCell>
      </TableRow>
      {needReason && (
        <TableRow className='hover:bg-transparent'>
          <TableCell />
          <TableCell />
          <TableCell colSpan={7} className='ps-8 pt-0 pb-2'>
            {readOnly ? (
              <span className='text-muted-foreground text-sm'>Lý do: {draft.reason || '—'}</span>
            ) : (
              // Thiếu lý do: viền vàng nhắc (chưa phải lỗi) — chỉ chặn ở bước Hoàn thành.
              <Input
                className={cn(
                  'h-8 max-w-md',
                  !draft.reason.trim() && 'border-amber-400 bg-amber-50/60 placeholder:text-amber-700/70 dark:bg-amber-500/10'
                )}
                placeholder='Nhập lý do lệch (cần có để hoàn thành)'
                aria-label={`Lý do lệch lô ${line.lotNumber}`}
                value={draft.reason}
                onChange={(e) => onChange({ reason: e.target.value })}
              />
            )}
          </TableCell>
        </TableRow>
      )}
    </>
  )
}
