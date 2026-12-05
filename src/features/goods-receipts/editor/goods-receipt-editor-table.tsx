import { Fragment, useState, type ReactNode } from 'react'
import { Lock, PackageSearch, Trash2, X } from 'lucide-react'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DocQtyInput } from '@/components/stock-doc/doc-qty-input'
import { ItemNoteCell, QtyStepper } from '@/features/disposals/editor/disposal-editor-cells'
import { MoneyInput } from '@/features/suppliers/components/amount-input'
import { itemQty, lotMissing, type ItemDraft, type LotDraft } from './goods-receipt-draft'
import { DiscountPopover } from './goods-receipt-discount-popover'
import { LotFormDialog, PickLotDialog } from './goods-receipt-lot-dialogs'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

const HEAD = 'text-muted-foreground h-10 text-xs font-semibold'
const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
/**
 * SL gợi ý cho lô mới = SL đã gõ ở dòng trừ phần đã chia vào các lô. Thêm lô thì SL dòng thành tổng SL lô và bị khoá,
 * nên lô đầu phải mang sẵn SL đã gõ (trước đây mặc định 1 → gõ 100 rồi thêm lô thì SL tụt về 1).
 */
const remainingLotQty = (it: ItemDraft) => {
  const left = it.qty - it.lots.reduce((sum, l) => sum + l.qty, 0)
  return left > 0 ? left : 1
}

type LotModal = { item: ItemDraft; mode: 'add' | 'pick' | 'edit'; lot?: LotDraft } | null

/** Lưới nhập hàng KiotViet: Xoá · STT · Mã · Tên/Ghi chú · ĐVT · SL · Đơn giá · Giảm giá · Thành tiền; lô là dòng con. */
export function GoodsReceiptEditorTable({ editor, branchId, readOnly, highlightId, emptyContent }: {
  editor: GoodsReceiptEditor
  branchId: string | null
  readOnly: boolean
  highlightId: string | null
  emptyContent?: ReactNode
}) {
  const [modal, setModal] = useState<LotModal>(null)
  // Chế độ nhập giảm giá hiển thị theo dòng (lưu luôn là VND/đơn vị).
  const [discMode, setDiscMode] = useState<Record<string, 'vnd' | 'pct'>>({})
  const { items, header } = editor
  // Chế độ BE: SL/đơn giá chỉ số nguyên (giảm giá + ghi chú dòng BE đã có từ đợt 4).
  const be = editor.beMode
  const nameOf = (id: string) => editor.drugOf(id)?.name ?? id
  const takenFor = (it: ItemDraft, except?: string) => it.lots.filter((l) => l.key !== except).map((l) => l.lotNumber)

  return (
    <div data-tour='goods-receipt-editor-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
      <Table className='min-w-4xl' containerClassName='h-full overflow-auto'>
        <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
          <TableRow className='hover:bg-transparent'>
            <TableHead className={cn(HEAD, 'w-10')} />
            <TableHead className={cn(HEAD, 'w-12')}>STT</TableHead>
            <TableHead className={cn(HEAD, 'w-28')}>Mã hàng</TableHead>
            <TableHead className={HEAD}>
              Tên hàng
            </TableHead>
            <TableHead className={cn(HEAD, 'w-28')}>ĐVT</TableHead>
            <TableHead className={cn(HEAD, 'w-40 text-end')}>Số lượng</TableHead>
            <TableHead className={cn(HEAD, 'w-32 text-end')}>Đơn giá</TableHead>
            <TableHead className={cn(HEAD, 'w-28 text-end')}>Giảm giá</TableHead>
            <TableHead className={cn(HEAD, 'w-32 text-end')}>Thành tiền</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 && (
            <TableRow className='hover:bg-transparent'>
              <TableCell colSpan={9} className='text-center whitespace-normal'>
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
          {items.map((it, i) => {
            const d = editor.drugOf(it.drugId)
            const qty = itemQty(it)
            const lotsMode = editor.tracksLots(it.drugId)
            // Hàng theo lô: SL luôn = tổng SL các lô, nhập ở từng lô — khoá ô SL ngay cả khi chưa có lô để khỏi gõ nhầm.
            const locked = lotsMode || it.lots.length > 0
            const name = d?.name ?? it.drugId
            const mode = discMode[it.key] ?? 'vnd'
            const shownDisc = mode === 'pct' ? (it.unitCost > 0 ? Math.round((it.discount / it.unitCost) * 10000) / 100 : 0) : it.discount
            // BE: SL chỉ nguyên (gõ thập phân → làm tròn xuống).
            const setQty = (v: string) => editor.updateItem(it.key, { qty: be ? Math.floor(Number(v || 0)) : Number(v || 0) })
            return (
              <Fragment key={it.key}>
                <TableRow id={`gr-drug-${it.drugId}`} className={cn('transition-colors', highlightId === it.drugId && 'bg-primary/10')}>
                  <TableCell className='py-1.5'>
                    {!readOnly && (
                      <Button variant='ghost' size='icon' className='text-muted-foreground hover:text-destructive size-7'
                        aria-label={`Xoá ${name} khỏi phiếu`} onClick={() => editor.removeItem(it.key)}>
                        <Trash2 className='size-4' />
                      </Button>
                    )}
                  </TableCell>
                  <TableCell className='text-muted-foreground'>{i + 1}</TableCell>
                  <TableCell className='font-medium text-sky-700 dark:text-sky-400'>{d?.code}</TableCell>
                  <TableCell className='whitespace-normal'>
                    <span className='font-medium'>{name}</span>
                    <ItemNoteCell note={header.itemNotes[it.drugId]} readOnly={readOnly} drugName={name}
                      onChange={(v) => {
                        const { [it.drugId]: _old, ...rest } = header.itemNotes
                        editor.setHeader({ itemNotes: v.trim() ? { ...rest, [it.drugId]: v } : rest })
                      }} />
                  </TableCell>
                  <TableCell>
                    {readOnly ? editor.unitsOf(it.drugId).find((u) => u.id === it.unitId)?.name : (
                      <Select value={it.unitId} onValueChange={(u) => editor.changeUnit(it.key, u)}>
                        <SelectTrigger size='sm' aria-label={`ĐVT ${name}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {editor.unitsOf(it.drugId).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  </TableCell>
                  <TableCell className='py-1 text-end'>
                    {readOnly || locked ? (
                      // Khoá (SL = tổng lô): khoá đứng TRƯỚC số, lùi bằng nút + của stepper (24px + gap + đệm ô) để số thẳng cột với dòng sửa được.
                      <span className={cn('inline-flex items-center gap-1 font-medium tabular-nums', locked && !readOnly && 'pe-[37px]')}
                        title={locked ? (it.lots.length ? 'SL = tổng SL các lô' : 'Nhập lô bên dưới - SL = tổng SL các lô') : undefined}>
                        {locked && !readOnly && <Lock className='text-muted-foreground size-3.5' aria-hidden />}
                        {money(qty)}
                      </span>
                    ) : (
                      <QtyStepper value={qty} label={`SL ${name}`} onChange={setQty}>
                        <DocQtyInput inputKey={it.key} ariaLabel={`SL ${name}`} emptyHint={false} placeholder='0' zeroAsEmpty
                          size='sm' value={String(it.qty)} invalid={!(qty > 0)} onChange={setQty} />
                      </QtyStepper>
                    )}
                  </TableCell>
                  <TableCell className='py-1 text-end'>
                    {readOnly ? <span className='tabular-nums'>{money(it.unitCost)}</span> : (
                      <MoneyInput className='h-8 text-end' aria-label={`Đơn giá ${name}`} emptyValue={0} value={it.unitCost}
                        onChange={(v) => editor.updateItem(it.key, { unitCost: v ?? 0 })} />
                    )}
                  </TableCell>
                  <TableCell className='text-end'>
                    <DiscountPopover valueType={mode} value={shownDisc} base={it.unitCost} ariaLabel={`Giảm giá ${name}`} disabled={readOnly}
                      onChange={(t, v) => {
                        setDiscMode((m) => ({ ...m, [it.key]: t }))
                        editor.updateItem(it.key, { discount: t === 'pct' ? Math.round((it.unitCost * v) / 100) : v })
                      }}>
                      <button type='button' className='tabular-nums underline decoration-dotted underline-offset-4'>{money(it.discount)}</button>
                    </DiscountPopover>
                  </TableCell>
                  <TableCell className='text-end font-medium tabular-nums'>{money(qty * (it.unitCost - it.discount))}</TableCell>
                </TableRow>
                {lotsMode && (
                  <TableRow className='hover:bg-transparent border-0'>
                    <TableCell colSpan={3} />
                    <TableCell colSpan={6} className='py-1.5 whitespace-normal'>
                      <div className='flex flex-wrap items-center gap-1.5 text-xs'>
                        {it.lots.map((l) => (
                          <span key={l.key} className={cn('bg-muted inline-flex items-center gap-1 rounded border px-1.5 py-0.5', lotMissing(l).length > 0 && 'border-destructive')}>
                            <button type='button' disabled={readOnly} onClick={() => setModal({ item: it, mode: 'edit', lot: l })}>
                              {l.lotNumber.trim() ? <span className='font-medium'>{l.lotNumber}</span> : <span className='text-destructive font-medium'>Chưa có số lô</span>}
                              {l.expDate ? <> · HSD {formatIsoDate(l.expDate)}</> : <span className='text-destructive'> · Thiếu hạn dùng</span>}
                              {!l.mfgDate && <span className='text-destructive'> · Thiếu ngày SX</span>} · {money(l.qty)}
                            </button>
                            {!readOnly && (
                              <button type='button' aria-label={`Bỏ lô ${l.lotNumber}`} className='hover:text-destructive'
                                onClick={() => editor.setLots(it.key, it.lots.filter((x) => x.key !== l.key))}>
                                <X className='size-3' />
                              </button>
                            )}
                          </span>
                        ))}
                        {!readOnly && (
                          <>
                            <button type='button' className='text-primary hover:underline' onClick={() => setModal({ item: it, mode: 'add' })}>
                              + Nhập lô, hạn sử dụng
                            </button>
                            <button type='button' className='text-primary hover:underline' onClick={() => setModal({ item: it, mode: 'pick' })}>
                              Chọn lô
                            </button>
                          </>
                        )}
                        {!readOnly && it.lots.length === 0 && <span className='text-amber-600'>Chưa nhập lô</span>}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
      {modal && modal.mode !== 'pick' && (
        <LotFormDialog open onOpenChange={(v) => !v && setModal(null)} initial={modal.lot} drugName={nameOf(modal.item.drugId)}
          defaultQty={remainingLotQty(modal.item)}
          takenNumbers={takenFor(modal.item, modal.lot?.key)}
          onSubmit={(lot) => editor.setLots(modal.item.key, modal.lot
            ? modal.item.lots.map((x) => (x.key === lot.key ? lot : x))
            : [...modal.item.lots, lot])} />
      )}
      {modal?.mode === 'pick' && (
        <PickLotDialog open onOpenChange={(v) => !v && setModal(null)} branchId={branchId} drugId={modal.item.drugId} drugName={nameOf(modal.item.drugId)}
          takenNumbers={takenFor(modal.item)}
          onSubmit={(lots) => editor.setLots(modal.item.key, [...modal.item.lots, ...lots])} />
      )}
    </div>
  )
}
