import { Fragment, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, PackageSearch, Trash2 } from 'lucide-react'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DocQtyInput } from '@/components/stock-doc/doc-qty-input'
import type { GroupLot, LotGroup } from '@/components/stock-doc/stock-doc-lot-groups'
import { money } from '../components/disposals-columns'
import { ExpiryBadge, ItemNoteCell, QtyStepper, stockTitle } from './disposal-editor-cells'

type Props = {
  groups: LotGroup[]
  readOnly: boolean
  /** Ghi chú theo dòng hàng: drugId → ghi chú. */
  itemNotes: Record<string, string>
  onNote: (drugId: string, value: string) => void
  /** Thuốc vừa được chọn lại từ ô tìm — nháy sáng. */
  highlightId: string | null
  onTotal: (drugId: string, total: number) => void
  onLot: (lotId: string, value: string) => void
  onRemove: (drugId: string) => void
  /** Nội dung khi phiếu chưa có hàng (khối nhập Excel kiểu KiotViet). */
  emptyContent?: ReactNode
}

const HEAD = 'text-muted-foreground h-10 text-xs font-semibold'
// Lô hết hạn KHÔNG phải lý do đỏ ở phiếu huỷ — chỉ vượt tồn mới đỏ.
const overTitle = (l: GroupLot) => (l.over ? `Vượt tồn: lô chỉ còn ${money(l.onHand ?? 0)}` : undefined)

/** Ô SL: nhập được khi phiếu tạm, số thường khi chỉ xem. */
function Qty({ inputKey, value, readOnly, invalid, title, label, onChange }: {
  inputKey: string
  value: number
  readOnly: boolean
  invalid?: boolean
  title?: string
  label: string
  onChange: (v: string) => void
}) {
  if (readOnly) return <span className='font-medium tabular-nums'>{money(value)}</span>
  return (
    <DocQtyInput
      inputKey={inputKey}
      ariaLabel={label}
      emptyHint={false}
      placeholder='0'
      zeroAsEmpty
      value={String(value)}
      invalid={invalid}
      title={title}
      onChange={onChange}
    />
  )
}

/** Bảng phiếu: STT · Mã hàng · Tên hàng · ĐVT · SL huỷ · Giá vốn · Giá trị huỷ (KiotViet); lô là dòng con. */
export function DisposalEditorTable({ groups, readOnly, itemNotes, onNote, highlightId, onTotal, onLot, onRemove, emptyContent }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setCollapsed((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div data-tour='disposals-editor-lines' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
      <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
        <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
          <TableRow className='hover:bg-transparent'>
            <TableHead className={cn(HEAD, 'w-10')} />
            <TableHead className={cn(HEAD, 'w-12')}>STT</TableHead>
            <TableHead className={cn(HEAD, 'w-28')}>Mã hàng</TableHead>
            <TableHead className={HEAD}>Tên hàng</TableHead>
            <TableHead className={cn(HEAD, 'w-24')}>ĐVT</TableHead>
            <TableHead className={cn(HEAD, 'w-44 text-end')}>SL huỷ</TableHead>
            <TableHead className={cn(HEAD, 'w-28 text-end')}>Giá vốn</TableHead>
            <TableHead className={cn(HEAD, 'w-32 text-end')}>Giá trị huỷ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.length === 0 && (
            <TableRow className='hover:bg-transparent'>
              <TableCell colSpan={8} className='text-center whitespace-normal'>
                {!readOnly && emptyContent ? (
                  emptyContent
                ) : (
                  <div className='py-16'>
                    <PackageSearch className='text-muted-foreground/60 mx-auto mb-3 size-10' />
                    <p className='font-medium'>Chưa có hàng nào trong phiếu</p>
                  </div>
                )}
              </TableCell>
            </TableRow>
          )}
          {groups.map((g, i) => {
            const open = !collapsed.has(g.drugId)
            const only = g.lots[0]
            return (
              <Fragment key={g.drugId}>
                <TableRow
                  id={`dp-drug-${g.drugId}`}
                  className={cn('bg-muted/20 transition-colors', highlightId === g.drugId && 'bg-primary/10')}
                >
                  <TableCell className='py-1.5'>
                    {!readOnly && (
                      <Button
                        variant='ghost'
                        size='icon'
                        className='text-muted-foreground hover:text-destructive size-7'
                        aria-label={`Xoá ${g.drugName} khỏi phiếu`}
                        onClick={() => onRemove(g.drugId)}
                      >
                        <Trash2 className='size-4' />
                      </Button>
                    )}
                  </TableCell>
                  <TableCell className='text-muted-foreground'>{i + 1}</TableCell>
                  <TableCell className='font-medium text-sky-700 dark:text-sky-400'>{g.drugCode}</TableCell>
                  <TableCell className='whitespace-normal'>
                    {g.noLot ? (
                      <>
                        <span className='font-medium'>{g.drugName}</span>
                        <ExpiryBadge expDate={only.expDate} />
                      </>
                    ) : (
                      <button type='button' className='flex items-center gap-1 text-start font-medium' onClick={() => toggle(g.drugId)}>
                        {open ? <ChevronDown className='size-4 shrink-0' /> : <ChevronRight className='size-4 shrink-0' />}
                        {g.drugName}
                        <span className='text-muted-foreground ms-1 text-xs font-normal'>({g.lots.length} lô)</span>
                      </button>
                    )}
                    <ItemNoteCell note={itemNotes[g.drugId]} readOnly={readOnly} drugName={g.drugName}
                      onChange={(v) => onNote(g.drugId, v)} />
                  </TableCell>
                  <TableCell>{g.unitName}</TableCell>
                  <TableCell className='py-1 text-end'>
                    {(() => {
                      // Hàng không lô: ô tổng = ô của lô ngầm. Có lô: gõ tổng → rải theo HSD tăng dần.
                      const change = (v: string) => (g.noLot ? onLot(only.lotId, v) : onTotal(g.drugId, Number(v || 0)))
                      const overMsg = g.noLot ? overTitle(only) : g.over ? 'Có lô vượt tồn' : undefined
                      const qty = (
                        <Qty
                          inputKey={g.drugId}
                          label={`SL huỷ ${g.drugName}`}
                          value={g.total}
                          readOnly={readOnly}
                          invalid={g.noLot ? only.over : g.over}
                          title={overMsg ?? stockTitle(g)}
                          onChange={change}
                        />
                      )
                      return readOnly ? qty : (
                        <QtyStepper value={g.total} label={`SL huỷ ${g.drugName}`} onChange={change}>{qty}</QtyStepper>
                      )
                    })()}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{money(g.unitCost)}</TableCell>
                  <TableCell className='text-end font-medium tabular-nums'>{money(g.value)}</TableCell>
                </TableRow>
                {open && !g.noLot &&
                  g.lots.map((l) => (
                    <TableRow key={l.lotId} className='hover:bg-muted/30 border-0'>
                      <TableCell />
                      <TableCell />
                      <TableCell colSpan={3} className='text-muted-foreground ps-8 text-sm'>
                        Lô <span className='text-foreground font-medium'>{formatLotNumber(l.lotNumber)}</span>
                        {!isNoExpiry(l.expDate) && <> · HSD {formatIsoDate(l.expDate)}</>}
                        <ExpiryBadge expDate={l.expDate} />
                        {l.onHand !== null && (
                          <> · Tồn <span className={cn('tabular-nums', l.over && 'text-destructive font-medium')}>{money(l.onHand)}</span></>
                        )}
                      </TableCell>
                      <TableCell className='py-1 text-end'>
                        {/* Hai spacer thay cho nút −/+ để ô SL của lô thẳng cột với dòng hàng. */}
                        <div className='flex items-center justify-end gap-0.5'>
                          {!readOnly && <span className='size-6 shrink-0' aria-hidden />}
                          <Qty
                            inputKey={l.lotId}
                            label={`SL huỷ lô ${formatLotNumber(l.lotNumber)}`}
                            value={l.qty}
                            readOnly={readOnly}
                            invalid={l.over}
                            title={overTitle(l)}
                            onChange={(v) => onLot(l.lotId, v)}
                          />
                          {!readOnly && <span className='size-6 shrink-0' aria-hidden />}
                        </div>
                      </TableCell>
                      <TableCell />
                      <TableCell className='text-muted-foreground text-end tabular-nums'>{money(l.qty * g.unitCost)}</TableCell>
                    </TableRow>
                  ))}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
