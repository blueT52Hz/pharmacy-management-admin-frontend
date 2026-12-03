import { type ReactNode } from 'react'
import { PackageSearch, Trash2 } from 'lucide-react'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { ExpiryBadge } from '@/components/expiry-badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DocQtyInput } from '@/components/stock-doc/doc-qty-input'
import type { ViewLine } from './use-transfer-editor'

const HEAD = 'text-muted-foreground h-10 text-xs font-semibold'
const num = (n: number) => n.toLocaleString('vi-VN')

type Props = {
  lines: ViewLine[]
  highlightId: string | null
  onQty: (index: number, qty: number) => void
  /** Gõ xong SL (rời ô) → editor tự tách lô nếu vượt tồn. */
  onCommit: (index: number) => void
  onLot: (index: number, lotId: string) => void
  onRemove: (index: number) => void
  /** Nội dung khi phiếu chưa có hàng (khối nhập Excel). */
  emptyContent?: ReactNode
}

/** Lý do dòng đỏ — rê chuột vào ô SL để xem. */
const overTitle = (l: ViewLine) =>
  l.onHand === null
    ? 'Lô không còn khả dụng (hết tồn, hết hạn hoặc bị khoá) — hãy chọn lô khác'
    : l.qty > l.onHand
      ? `Vượt tồn: lô chỉ còn ${num(l.onHand)}`
      : 'Lô không còn khả dụng — hãy chọn lô khác'

/** Bảng phiếu điều chuyển: Hàng · Lô · HSD · Tồn lô · SL chuyển · xoá. Mỗi dòng là một lô; hàng nhiều lô xếp liền nhau. */
export function TransferEditorTable({ lines, highlightId, onQty, onCommit, onLot, onRemove, emptyContent }: Props) {
  return (
    <div data-tour='stock-transfers-editor-lines' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
      <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
        <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
          <TableRow className='hover:bg-transparent'>
            <TableHead className={cn(HEAD, 'w-12')}>STT</TableHead>
            <TableHead className={HEAD}>Hàng</TableHead>
            <TableHead className={cn(HEAD, 'w-56')}>Lô</TableHead>
            <TableHead className={cn(HEAD, 'w-32')}>HSD</TableHead>
            <TableHead className={cn(HEAD, 'w-24 text-end')}>Tồn lô</TableHead>
            <TableHead className={cn(HEAD, 'w-36 text-end')}>SL chuyển</TableHead>
            <TableHead className={cn(HEAD, 'w-10')} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.length === 0 && (
            <TableRow className='hover:bg-transparent'>
              <TableCell colSpan={7} className='text-center whitespace-normal'>
                {emptyContent ?? (
                  <div className='py-16'>
                    <PackageSearch className='text-muted-foreground/60 mx-auto mb-3 size-10' />
                    <p className='font-medium'>Chưa có hàng nào trong phiếu</p>
                  </div>
                )}
              </TableCell>
            </TableRow>
          )}
          {lines.map((l, i) => {
            const first = i === 0 || lines[i - 1].drugId !== l.drugId
            const lotOptions = l.options.some((o) => o.lotId === l.lotId) ? l.options : []
            return (
              <TableRow
                key={l.lotId}
                id={`tf-drug-${l.drugId}-${l.lotId}`}
                className={cn('transition-colors', !first && 'border-t-0', highlightId === l.drugId && 'bg-primary/10')}
              >
                <TableCell className='text-muted-foreground'>{i + 1}</TableCell>
                <TableCell className='whitespace-normal'>
                  {first ? (
                    <>
                      <span className='font-medium text-sky-700 dark:text-sky-400'>{l.drugCode}</span>
                      <span className='ms-2 font-medium'>{l.drugName}</span>
                      {l.unitName && <span className='text-muted-foreground ms-1 text-xs'>({l.unitName})</span>}
                    </>
                  ) : (
                    <span className='text-muted-foreground ps-4 text-xs'>↳ cùng hàng, lô khác</span>
                  )}
                </TableCell>
                <TableCell className='py-1'>
                  <Select value={l.lotId} onValueChange={(v) => onLot(l.index, v)}>
                    <SelectTrigger size='sm' className='w-full' aria-label={`Lô của ${l.drugName}`} aria-invalid={l.over && l.onHand === null}>
                      <SelectValue>{formatLotNumber(l.lotNumber)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {lotOptions.length === 0 && (
                        <SelectItem value={l.lotId} disabled>{formatLotNumber(l.lotNumber)} (không còn khả dụng)</SelectItem>
                      )}
                      {l.options.map((o) => (
                        <SelectItem key={o.lotId} value={o.lotId}>
                          {formatLotNumber(o.lotNumber)}
                          {!isNoExpiry(o.expDate) && ` · HSD ${formatIsoDate(o.expDate)}`} · tồn {num(o.onHand)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  {isNoExpiry(l.expDate) || !l.expDate ? '—' : formatIsoDate(l.expDate)}
                  {l.expDate && !isNoExpiry(l.expDate) && <ExpiryBadge expDate={l.expDate} />}
                </TableCell>
                <TableCell className={cn('text-end tabular-nums', l.over && 'text-destructive font-medium')}>
                  {l.onHand === null ? '—' : num(l.onHand)}
                </TableCell>
                <TableCell className='py-1 text-end'>
                  <DocQtyInput
                    inputKey={l.lotId}
                    ariaLabel={`SL chuyển ${l.drugName} lô ${formatLotNumber(l.lotNumber)}`}
                    emptyHint={false}
                    placeholder='0'
                    zeroAsEmpty
                    value={String(l.qty)}
                    invalid={l.over}
                    title={l.over ? overTitle(l) : undefined}
                    onChange={(v) => onQty(l.index, Number(v || 0))}
                    onCommit={() => onCommit(l.index)}
                  />
                </TableCell>
                <TableCell className='py-1.5'>
                  <Button
                    variant='ghost'
                    size='icon'
                    className='text-muted-foreground hover:text-destructive size-7'
                    aria-label={`Xoá ${l.drugName} lô ${formatLotNumber(l.lotNumber)} khỏi phiếu`}
                    onClick={() => onRemove(l.index)}
                  >
                    <Trash2 className='size-4' />
                  </Button>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
