import type { ReactNode } from 'react'
import { History, UserRound } from 'lucide-react'
import type { StockCountDetail } from '@/api/contract'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { formatCountDateTime } from '../components/stock-counts-columns'
import { StockCountStatusBadge } from '../components/stock-count-status-badge'
import type { RecentItem, StockCountEditor } from './use-stock-count-editor'

type Props = {
  count: StockCountDetail | undefined
  editor: StockCountEditor
  readOnly: boolean
  creatorName: string
  totalCounted: number
  onPickRecent: (item: RecentItem) => void
  actions: ReactNode
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[7.5rem_1fr] items-center gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <div className='min-w-0'>{children}</div>
    </div>
  )
}

/** Panel phải của trang kiểm kho (KiotViet): người tạo, thời gian, mã, trạng thái, ghi chú, kiểm gần đây. */
export function CountEditorSidePanel({ count, editor, readOnly, creatorName, totalCounted, onPickRecent, actions }: Props) {
  return (
    <aside className='bg-card flex min-h-0 w-full flex-col gap-3 rounded-md border p-3 lg:w-[22rem] lg:shrink-0'>
      <div className='flex items-center justify-between gap-2 text-sm'>
        <span className='flex min-w-0 items-center gap-1.5 font-medium'>
          <UserRound className='text-muted-foreground size-4 shrink-0' />
          <span className='truncate'>{creatorName}</span>
        </span>
        {readOnly ? (
          <span className='text-muted-foreground'>{formatCountDateTime(count?.countDate)}</span>
        ) : (
          <Input
            type='datetime-local'
            aria-label='Thời gian kiểm'
            className='h-8 w-auto'
            value={editor.countDate}
            onChange={(e) => e.target.value && editor.setCountDate(e.target.value)}
          />
        )}
      </div>

      <Field label='Mã kiểm kho'>
        <Input className='h-8' disabled value={count?.code ?? ''} placeholder='Mã phiếu tự động' />
      </Field>
      <Field label='Trạng thái'>
        <StockCountStatusBadge status={count?.status ?? 'draft'} />
      </Field>
      <Field label='Tổng SL thực tế'>
        <span className='font-semibold tabular-nums'>{totalCounted.toLocaleString('vi-VN')}</span>
      </Field>
      {count?.status === 'completed' && (
        <>
          <Field label='Ngày cân bằng'>{formatCountDateTime(count.completedAt)}</Field>
          <Field label='Người cân bằng'>{count.completedByName ?? '—'}</Field>
        </>
      )}

      <Textarea
        rows={3}
        placeholder='Ghi chú'
        aria-label='Ghi chú'
        readOnly={readOnly}
        value={editor.note}
        onChange={(e) => editor.setNote(e.target.value)}
      />

      {count?.status === 'completed' ? (
        <DqgStatusBlock docType='stock_taking' docId={count.id} />
      ) : (
        <div className='flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border'>
          <div className='bg-muted/50 flex items-center gap-1.5 px-3 py-2 text-sm font-semibold'>
            <History className='size-4' /> Kiểm gần đây
          </div>
          <ScrollArea className='min-h-24 flex-1'>
            {editor.recent.length === 0 ? (
              <p className='text-muted-foreground px-3 py-3 text-xs'>Hàng vừa thêm hoặc vừa nhập số sẽ hiện ở đây</p>
            ) : (
              <ul className='py-1'>
                {editor.recent.map((r) => (
                  <li key={r.drugId}>
                    <button
                      type='button'
                      className='hover:bg-accent w-full truncate px-3 py-1.5 text-start text-sm'
                      onClick={() => onPickRecent(r)}
                    >
                      {r.drugName}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>
        </div>
      )}

      {!readOnly && <div className='mt-auto'>{actions}</div>}
    </aside>
  )
}
