import { Fragment, type ReactNode } from 'react'
import { PackageSearch, Trash2 } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { BeMissing } from '@/components/be-missing'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DocQtyInput } from '@/components/stock-doc/doc-qty-input'
import { ExpiryBadge, ItemNoteCell } from '@/features/disposals/editor/disposal-editor-cells'
import { MoneyInput } from '@/features/suppliers/components/amount-input'
import { money } from '../components/purchase-returns-columns'
import type { ReturnGroup, ReturnLot } from './purchase-return-groups'

type Props = {
  groups: ReturnGroup[]
  readOnly: boolean
  /** Trả theo phiếu: không xoá được thuốc (bảng cố định theo phiếu gốc). */
  fixedRows: boolean
  itemNotes: Record<string, string>
  highlightId: string | null
  onNote: (drugId: string, v: string) => void
  onQty: (key: string, v: string) => void
  onPrice: (drugId: string, v: number) => void
  onRemove: (drugId: string) => void
  emptyContent?: ReactNode
}

const HEAD = 'text-muted-foreground h-10 text-xs font-semibold'
const overTitle = (l: ReturnLot) => (l.over ? `Vượt số còn trả được / tồn lô (tối đa ${money(l.max ?? 0)})` : undefined)

/** Ô SL kèm "/tối đa" bên dưới như KiotViet; chỉ xem thì số thường. */
function Qty({ lot, readOnly, label, onChange }: { lot: ReturnLot; readOnly: boolean; label: string; onChange: (v: string) => void }) {
  if (readOnly) return <span className='font-medium tabular-nums'>{money(lot.qty)}</span>
  return (
    <div className='flex flex-col items-end'>
      <DocQtyInput inputKey={lot.key} ariaLabel={label} emptyHint={false} placeholder='0' value={String(lot.qty)}
        invalid={lot.over} title={overTitle(lot)} onChange={onChange} />
      {lot.max !== null && <span className='text-muted-foreground text-xs tabular-nums'>/{money(lot.max)}</span>}
    </div>
  )
}

/** Bảng: STT · Mã hàng · Tên hàng · ĐVT · Số lượng · Giá nhập · Giá trả lại · Thành tiền (KiotViet); lô là dòng con. */
export function PurchaseReturnEditorTable(p: Props) {
  // BE không có giá trả lại / thành tiền (chỉ SL); "Giá nhập" là giá vốn tạm tính.
  const real = isRealDomain('purchase-return')
  const missing = (n: number) => (real ? <BeMissing>{money(n)}</BeMissing> : money(n))
  return (
    <div className='min-h-0 flex-1 overflow-hidden rounded-md border'>
      <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
        <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
          <TableRow className='hover:bg-transparent'>
            <TableHead className={cn(HEAD, 'w-10')} />
            <TableHead className={cn(HEAD, 'w-12')}>STT</TableHead>
            <TableHead className={cn(HEAD, 'w-28')}>Mã hàng</TableHead>
            <TableHead className={HEAD}>Tên hàng</TableHead>
            <TableHead className={cn(HEAD, 'w-20')}>ĐVT</TableHead>
            <TableHead className={cn(HEAD, 'w-28 text-end')}>Số lượng</TableHead>
            <TableHead className={cn(HEAD, 'w-28 text-end')}>Giá nhập</TableHead>
            <TableHead className={cn(HEAD, 'w-32 text-end')}>Giá trả lại</TableHead>
            <TableHead className={cn(HEAD, 'w-32 text-end')}>Thành tiền</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {p.groups.length === 0 && (
            <TableRow className='hover:bg-transparent'>
              <TableCell colSpan={9} className='text-center whitespace-normal'>
                {p.emptyContent ?? (
                  <div className='py-16'>
                    <PackageSearch className='text-muted-foreground/60 mx-auto mb-3 size-10' />
                    <p className='font-medium'>Chưa có hàng nào trong phiếu</p>
                  </div>
                )}
              </TableCell>
            </TableRow>
          )}
          {p.groups.map((g, i) => {
            const single = g.lots.length === 1 ? g.lots[0] : null
            return (
              <Fragment key={g.drugId}>
                <TableRow id={`pr-drug-${g.drugId}`} className={cn('bg-muted/20 transition-colors', p.highlightId === g.drugId && 'bg-primary/10')}>
                  <TableCell className='py-1.5'>
                    {!p.readOnly && !p.fixedRows && (
                      <Button variant='ghost' size='icon' className='text-muted-foreground hover:text-destructive size-7'
                        aria-label={`Xoá ${g.drugName} khỏi phiếu`} onClick={() => p.onRemove(g.drugId)}>
                        <Trash2 className='size-4' />
                      </Button>
                    )}
                  </TableCell>
                  <TableCell className='text-muted-foreground'>{i + 1}</TableCell>
                  <TableCell className='font-medium text-sky-700 dark:text-sky-400'>{g.drugCode}</TableCell>
                  <TableCell className='whitespace-normal'>
                    <span className='font-medium'>{g.drugName}</span>
                    {g.noLot && single && <ExpiryBadge expDate={single.expDate} />}
                    {g.noLot && single?.blockStatus && <BatchStatusBadge status={single.blockStatus} className='ms-1.5' />}
                    <ItemNoteCell note={p.itemNotes[g.drugId]} readOnly={p.readOnly} drugName={g.drugName} onChange={(v) => p.onNote(g.drugId, v)} />
                  </TableCell>
                  <TableCell>{g.unitName}</TableCell>
                  <TableCell className='py-1 text-end'>
                    {/* Hàng không lô: nhập ở dòng thuốc. Có lô: tổng chỉ xem, nhập ở từng lô. */}
                    {g.noLot && single
                      ? <Qty lot={single} readOnly={p.readOnly} label={`SL trả ${g.drugName}`} onChange={(v) => p.onQty(single.key, v)} />
                      : <span className={cn('font-medium tabular-nums', g.over && 'text-destructive')}>{money(g.total)}</span>}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{money(g.unitCost)}</TableCell>
                  <TableCell className='py-1 text-end'>
                    {p.readOnly || real ? <span className='tabular-nums'>{missing(g.returnPrice)}</span> : (
                      <MoneyInput className='ms-auto h-8 w-28 text-end' aria-label={`Giá trả lại ${g.drugName}`} value={g.returnPrice}
                        onChange={(v) => p.onPrice(g.drugId, v ?? 0)} />
                    )}
                  </TableCell>
                  <TableCell className='text-end font-medium tabular-nums'>{missing(g.value)}</TableCell>
                </TableRow>
                {!g.noLot && g.lots.map((l) => (
                  <TableRow key={l.key} className='hover:bg-muted/30 border-0'>
                    <TableCell /><TableCell />
                    <TableCell colSpan={3} className='text-muted-foreground ps-8 text-sm'>
                      Lô <span className='text-foreground font-medium'>{formatLotNumber(l.lotNumber)}</span>
                      {!isNoExpiry(l.expDate) && <> · HSD {formatIsoDate(l.expDate)}</>}
                      <ExpiryBadge expDate={l.expDate} />
                      {l.blockStatus && <BatchStatusBadge status={l.blockStatus} className='ms-1.5' />}
                    </TableCell>
                    <TableCell className='py-1 text-end'>
                      <Qty lot={l} readOnly={p.readOnly} label={`SL trả lô ${formatLotNumber(l.lotNumber)}`} onChange={(v) => p.onQty(l.key, v)} />
                    </TableCell>
                    <TableCell /><TableCell />
                    <TableCell className='text-muted-foreground text-end tabular-nums'>{missing(l.qty * g.returnPrice)}</TableCell>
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
