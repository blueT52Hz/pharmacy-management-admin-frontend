import type { ReactNode } from 'react'
import type { StockTransferDetail } from '@/api/contract'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { TransferStatusBadge } from '../components/transfer-status-badge'
import type { TransferEditor } from './use-transfer-editor'

/** BE `CreateTransferDto.note`: bắt buộc, ≤1000 ký tự. */
export const NOTE_MAX = 1000

type Props = {
  doc: StockTransferDetail | undefined
  editor: TransferEditor
  fromName: string
  receivers: { id: string; name: string }[]
  /** Đã bấm lưu một lần / còn thiếu → đánh dấu đỏ ô bắt buộc. */
  showMissing: boolean
  actions: ReactNode
}

/** Một dòng nhãn | ô: cùng lưới để mọi ô thẳng hàng. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid min-h-8 grid-cols-[6.5rem_1fr] items-start gap-2 text-sm'>
      <span className='text-muted-foreground leading-8'>{label}</span>
      <div className='min-w-0'>{children}</div>
    </div>
  )
}

function Total({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className='flex items-baseline justify-between gap-3 text-sm'>
      <span className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
      <span className={strong ? 'text-primary text-lg font-bold tabular-nums' : 'font-medium tabular-nums'}>{value}</span>
    </div>
  )
}

/** Panel phải (như các phiếu kho khác): đầu phiếu — chi nhánh gửi / nhận, lý do — tổng kết, thao tác ở đáy. */
export function TransferSidePanel({ doc, editor, fromName, receivers, showMissing, actions }: Props) {
  const h = editor.header
  const drugCount = new Set(editor.lines.map((l) => l.drugId)).size
  return (
    <aside data-tour='stock-transfers-editor-panel' className='bg-card flex min-h-0 w-full flex-col rounded-md border lg:w-[22rem]'>
      <header className='flex items-center justify-between gap-2 border-b px-4 py-3'>
        <h3 className='text-sm font-semibold'>Thông tin phiếu</h3>
        <TransferStatusBadge status={doc?.status ?? 'draft'} />
      </header>

      <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4'>
        <div className='space-y-2.5'>
          {doc && <Field label='Mã phiếu'><span className='flex h-8 items-center font-medium'>{doc.code}</span></Field>}
          <Field label='Chi nhánh gửi'>
            <Input className='h-8' aria-label='Chi nhánh gửi' value={fromName} readOnly disabled />
          </Field>
          <Field label='Chi nhánh nhận'>
            <Select value={h.toBranchId} onValueChange={(toBranchId) => editor.setHeader({ toBranchId })}>
              <SelectTrigger size='sm' className='w-full' aria-label='Chi nhánh nhận' aria-invalid={showMissing && !h.toBranchId}>
                <SelectValue placeholder='Chọn chi nhánh nhận' />
              </SelectTrigger>
              <SelectContent>
                {receivers.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div data-tour='stock-transfers-editor-summary' className='bg-muted/40 space-y-1.5 rounded-md border px-3 py-2.5'>
          <Total label='Số mặt hàng' value={drugCount.toLocaleString('vi-VN')} />
          <Total label='Số dòng (lô)' value={editor.lines.length.toLocaleString('vi-VN')} />
          <div className='border-t pt-1.5'>
            <Total label='Tổng SL chuyển' value={editor.totalQty.toLocaleString('vi-VN')} strong />
          </div>
        </div>

        <div className='space-y-1.5'>
          <span className='text-muted-foreground text-sm'>Lý do chuyển <span className='text-destructive'>*</span></span>
          <Textarea
            rows={3}
            aria-label='Lý do chuyển'
            maxLength={NOTE_MAX}
            className='resize-none'
            placeholder='Ví dụ: bổ sung hàng cho chi nhánh nhận'
            aria-invalid={showMissing && !h.note.trim()}
            value={h.note}
            onChange={(e) => editor.setHeader({ note: e.target.value })}
          />
        </div>
      </div>

      <footer data-tour='stock-transfers-editor-actions' className='border-t px-4 py-3 empty:hidden'>{actions}</footer>
    </aside>
  )
}
