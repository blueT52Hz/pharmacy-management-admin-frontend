import type { StockCountLine } from '@/api/contract'
import type { TransferLineInfo } from '@/features/stock-transfers/components/use-transfer-line-info'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { ExpiryBadge } from '@/components/expiry-badge'
import { Input } from '@/components/ui/input'
import { TableCell, TableRow } from '@/components/ui/table'
import { draftDiff, parseCounted, type EntryDraft } from './count-entry-draft'
import { diffClass, formatDiff } from './stock-count-stats'

type Props = {
  line: StockCountLine
  meta: TransferLineInfo
  draft: EntryDraft
  onChange: (next: EntryDraft) => void
}

/** Một dòng nhập số đếm. Số đếm để trống cho tới khi người đếm gõ. */
export function CountEntryRow({ line, meta, draft, onChange }: Props) {
  const parsed = parseCounted(draft.counted)
  const diff = draftDiff(line, draft)
  const hasDiff = diff !== null && diff !== 0
  const reasonMissing = hasDiff && !draft.reason.trim()

  return (
    <TableRow>
      <TableCell className='font-medium'>{meta.drugName}</TableCell>
      <TableCell>{formatLotNumber(meta.lotNumber)}</TableCell>
      <TableCell>
        {meta.expDate ? (
          <div className='space-y-1'>
            <div>{formatIsoDate(meta.expDate)}</div>
            <ExpiryBadge expDate={meta.expDate} />
          </div>
        ) : (
          '—'
        )}
      </TableCell>
      <TableCell className='text-end'>{line.systemQty.toLocaleString('vi-VN')}</TableCell>
      <TableCell className='w-28'>
        <Input
          inputMode='numeric'
          className='h-8 text-end'
          placeholder='Nhập số đếm'
          value={draft.counted}
          aria-invalid={parsed === 'invalid'}
          onChange={(e) => onChange({ ...draft, counted: e.target.value })}
        />
      </TableCell>
      <TableCell className={`text-end ${diffClass(diff)}`}>{formatDiff(diff)}</TableCell>
      <TableCell className='min-w-48'>
        <Input
          className='h-8'
          placeholder={hasDiff ? 'Lý do lệch (bắt buộc)' : '—'}
          disabled={!hasDiff}
          value={hasDiff ? draft.reason : ''}
          aria-invalid={reasonMissing}
          onChange={(e) => onChange({ ...draft, reason: e.target.value })}
        />
      </TableCell>
    </TableRow>
  )
}
