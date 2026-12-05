import { useState } from 'react'
import { EXPENSE_KIND_LABELS } from '@/api/contract'
import { toVnd, type ExpenseKind } from '@/lib/goods-receipt-amounts'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ExpenseDraft } from './goods-receipt-draft'
import { DiscountPopover } from './goods-receipt-discount-popover'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

/**
 * Popup chi phí nhập (KiotViet): tick loại chi phí, sửa "Chi trên phiếu nhập" (VND/%).
 * Sửa trên bản sao; panel phải chỉ đổi khi đóng popup. Mục đã chọn nhưng loại đã ngừng vẫn hiện.
 */
export function ExpenseDialog({ kind, editor, open, onOpenChange }: {
  kind: ExpenseKind
  editor: GoodsReceiptEditor
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const base = editor.amounts.goodsAmount - editor.amounts.discount
  const [picked, setPicked] = useState<ExpenseDraft[]>(editor.header.expenses.filter((e) => e.kind === kind))
  const rows: ExpenseDraft[] = [
    ...picked.filter((p) => !editor.availableExpenseTypes(kind).some((t) => t.id === p.expenseTypeId)),
    ...editor.availableExpenseTypes(kind).map((t) => picked.find((p) => p.expenseTypeId === t.id)
      ?? { expenseTypeId: t.id, code: t.code, name: t.name, kind: t.kind, valueType: t.valueType, value: t.value }),
  ]
  const isOn = (id: string) => picked.some((p) => p.expenseTypeId === id)
  // Tick lại → mức mặc định của loại (row lấy từ danh mục).
  const toggle = (r: ExpenseDraft, on: boolean) => {
    const def = editor.availableExpenseTypes(kind).find((t) => t.id === r.expenseTypeId)
    setPicked((xs) => on
      ? [...xs, def ? { ...r, valueType: def.valueType, value: def.value } : r]
      : xs.filter((x) => x.expenseTypeId !== r.expenseTypeId))
  }
  const total = picked.reduce((s, p) => s + toVnd(p.valueType, p.value, base), 0)
  const close = (v: boolean) => {
    if (!v) editor.setExpenses(kind, picked)
    onOpenChange(v)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{EXPENSE_KIND_LABELS[kind]}</DialogTitle>
          <DialogDescription className='sr-only'>Chọn loại chi phí và nhập giá trị áp dụng cho phiếu nhập.</DialogDescription>
        </DialogHeader>
        <table className='w-full text-sm'>
          <thead className='text-muted-foreground border-b text-xs'>
            <tr>
              <th className='w-8 py-2 text-start'>
                <Checkbox aria-label='Chọn tất cả' checked={rows.length > 0 && rows.every((r) => isOn(r.expenseTypeId))}
                  onCheckedChange={(c) => rows.forEach((r) => isOn(r.expenseTypeId) !== (c === true) && toggle(r, c === true))} />
              </th>
              <th className='text-start'>Mã chi phí</th><th className='text-start'>Tên chi phí</th>
              <th className='text-end'>Mức chi</th><th className='text-end'>Chi trên phiếu nhập</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={5} className='text-muted-foreground py-6 text-center'>Chưa có loại chi phí - tạo trong Thiết lập → Mua hàng</td></tr>
            )}
            {rows.map((r) => {
              const p = picked.find((x) => x.expenseTypeId === r.expenseTypeId)
              return (
                <tr key={r.expenseTypeId} className='border-b last:border-0'>
                  <td className='py-2'><Checkbox checked={!!p} onCheckedChange={(c) => toggle(r, c === true)} /></td>
                  <td>{r.code}</td><td>{r.name}</td>
                  <td className='text-end tabular-nums'>{r.valueType === 'pct' ? `${r.value}%` : money(r.value)}</td>
                  <td className='text-end'>
                    <DiscountPopover title='Mức chi mới' valueType={p?.valueType ?? r.valueType} value={p?.value ?? r.value} base={base} max={Infinity}
                      ariaLabel={`Mức chi mới ${r.name}`} disabled={!p}
                      onChange={(t, v) => setPicked((xs) => xs.map((x) => (x.expenseTypeId === r.expenseTypeId ? { ...x, valueType: t, value: v } : x)))}>
                      <button type='button' className='tabular-nums underline decoration-dotted underline-offset-4'>
                        {p ? money(toVnd(p.valueType, p.value, base)) : 0}
                      </button>
                    </DiscountPopover>
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className='font-semibold'><td colSpan={4} className='pt-2 text-end'>Tổng</td><td className='pt-2 text-end tabular-nums'>{money(total)}</td></tr>
          </tfoot>
        </table>
        <DialogFooter><Button onClick={() => close(false)}>Xong</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
