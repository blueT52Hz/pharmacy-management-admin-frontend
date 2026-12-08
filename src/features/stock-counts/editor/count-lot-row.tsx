import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { formatIsoDate } from '@/lib/format-display'
import { diffDaysIso, vnTodayIso } from '@/lib/vn-time'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { TableCell, TableRow } from '@/components/ui/table'
import { diffClass, formatDiff } from '../components/stock-count-stats'
import type { LotDraft, LotView } from './count-editor-groups'
import { DocQtyInput } from '@/components/stock-doc/doc-qty-input'

export const fmtNum = (n: number | null) => (n === null ? '-' : n.toLocaleString('vi-VN'))

/** HSD: đã hết hạn → đỏ đậm; còn ≤ 90 ngày → cam — người đếm cần để ý tách riêng lô này. */
function expiryClass(ymd: string) {
  const days = diffDaysIso(vnTodayIso(), ymd.slice(0, 10)) // theo lịch giờ VN; nhận cả ISO đầy đủ
  if (days < 0) return 'text-destructive font-medium'
  if (days <= 90) return 'text-amber-600 dark:text-amber-400'
  return ''
}

type LotProps = {
  lot: LotView
  readOnly: boolean
  onChange: (patch: Partial<LotDraft>) => void
  /** Enter trên ô Thực tế: chốt lô để dòng được phân loại. */
  onConfirm: () => void
}

/** Ô "Thực tế" của một lô: ô nhập (phiếu tạm) hoặc số (chỉ xem). */
export function LotQtyCell({ lot, readOnly, onChange, onConfirm }: LotProps) {
  const { line, draft } = lot
  // Lô tồn 0 để trống: mặc định thực tế = 0 (khớp sổ sách), không bắt nhập.
  const zeroDefault = draft.counted === '' && line.systemQty === 0
  return readOnly ? (
    zeroDefault ? (
      <span className='text-muted-foreground text-sm'>0 (mặc định)</span>
    ) : (
      <span className='font-medium tabular-nums'>{draft.counted === '' ? '-' : fmtNum(Number(draft.counted))}</span>
    )
  ) : (
    <DocQtyInput
      inputKey={line.lotId}
      ariaLabel='Số lượng thực tế'
      value={draft.counted}
      onChange={(counted) => onChange({ counted })}
      placeholder={zeroDefault ? '0 (mặc định)' : undefined}
      emptyHint={!zeroDefault}
      // Gõ dở "2" (để thành "20") không được đẩy dòng sang tab Lệch/Khớp trước khi rời ô.
      commitOnBlur
      // Rời ô chỉ lưu số; Enter mới chốt để dòng chuyển khỏi Chưa kiểm.
      onEnter={onConfirm}
    />
  )
}

/** Hàng "Lý do lệch" ngay dưới lô (hoặc dưới dòng hàng không theo lô) khi lệch. */
export function LotReasonRow({ lot, readOnly, onChange }: LotProps) {
  const { line, draft, diff } = lot
  if (diff === null || diff === 0) return null
  return (
    <TableRow className='hover:bg-transparent'>
      <TableCell />
      <TableCell />
      <TableCell colSpan={7} className='ps-8 pt-0 pb-2'>
        {readOnly ? (
          <span className='text-muted-foreground text-sm'>Lý do: {draft.reason || '-'}</span>
        ) : (
          // Thiếu lý do: viền vàng nhắc (chưa phải lỗi) — chỉ chặn ở bước Hoàn thành.
          <Input
            className={cn(
              'h-8 max-w-md',
              !draft.reason.trim() && 'border-amber-400 bg-amber-50/60 placeholder:text-amber-700/70 dark:bg-amber-500/10'
            )}
            placeholder='Nhập lý do lệch (cần có để hoàn thành)'
            aria-label={`Lý do lệch ${formatLotNumber(line.lotNumber)}`}
            value={draft.reason}
            onChange={(e) => onChange({ reason: e.target.value })}
          />
        )}
      </TableCell>
    </TableRow>
  )
}

type LotRowProps = LotProps & {
  /** Chỉ nhóm đang Lệch mới hỏi lý do; nhóm còn Chưa kiểm thì chưa hiện. */
  showReason: boolean
}

/** Dòng lô (thụt dưới dòng thuốc) + hàng "Lý do lệch" khi nhóm đã Lệch. */
export function CountLotRows(props: LotRowProps) {
  const { line, diff } = props.lot
  const value = diff === null || line.unitCost === null ? null : diff * line.unitCost
  return (
    <>
      <TableRow className='hover:bg-muted/30 border-0'>
        <TableCell />
        <TableCell />
        <TableCell colSpan={3} className='text-muted-foreground ps-8 text-sm'>
          Lô <span className='text-foreground font-medium'>{formatLotNumber(line.lotNumber)}</span>
          {line.expDate && !isNoExpiry(line.expDate) && (
            <>
              {' · '}
              <span className={expiryClass(line.expDate)}>HSD {formatIsoDate(line.expDate)}</span>
            </>
          )}
        </TableCell>
        <TableCell className='text-end tabular-nums'>{fmtNum(line.systemQty)}</TableCell>
        <TableCell className='py-1 text-end'>
          <LotQtyCell {...props} />
        </TableCell>
        <TableCell className={cn('text-end tabular-nums', diffClass(diff))}>{formatDiff(diff)}</TableCell>
        <TableCell className={cn('text-end tabular-nums', diffClass(value))}>{fmtNum(value)}</TableCell>
      </TableRow>
      {props.showReason && (
        <LotReasonRow
          lot={props.lot}
          readOnly={props.readOnly}
          onChange={props.onChange}
          onConfirm={props.onConfirm}
        />
      )}
    </>
  )
}
