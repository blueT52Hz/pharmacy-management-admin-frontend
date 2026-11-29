import type { ReactNode } from 'react'
import { History, UserRound } from 'lucide-react'
import type { StockCountDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { DateTimeInput } from '@/components/date-time-input'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { formatCountDateTime } from '../components/stock-counts-columns'
import { StockCountStatusBadge } from '../components/stock-count-status-badge'
import type { RecentItem, StockCountEditor } from './use-stock-count-editor'
import { docDateBounds } from '@/lib/doc-date-window'
import { DocDateIssue } from '@/components/stock-doc/doc-date-issue'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

type Props = {
  count: StockCountDetail | undefined
  editor: StockCountEditor
  /** Khoá trường nhập (BE: nháp đã lưu chỉ đọc nhưng vẫn có nút Hoàn thành/Huỷ). */
  readOnly: boolean
  /** Hiện khối nút; mặc định = !readOnly. */
  showActions?: boolean
  creatorName: string
  totalCounted: number
  /** Tổng thực tế đã đếm của một thuốc (null = chưa đếm lô nào). */
  countedOf: (drugId: string) => number | null | undefined
  onPickRecent: (item: RecentItem) => void
  actions: ReactNode
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid min-h-8 grid-cols-[7.5rem_1fr] items-start gap-2 text-sm'>
      <span className='text-muted-foreground leading-8'>{label}</span>
      <div className='min-w-0'>{children}</div>
    </div>
  )
}

/** Panel phải của trang kiểm kho (KiotViet): người tạo, thời gian, mã, trạng thái, ghi chú, kiểm gần đây. */
export function CountEditorSidePanel({ count, editor, readOnly, showActions, creatorName, totalCounted, countedOf, onPickRecent, actions }: Props) {
  const locked = readOnly
  // Lý do kiểm kho chỉ BE có (bắt buộc khi lưu).
  const be = isRealDomain('stock-count')
  return (
    <aside data-tour='stock-count-editor-side-panel' className='bg-card flex min-h-0 w-full flex-col gap-3 rounded-md border p-3 lg:w-[22rem]'>
      {/* Người tạo một hàng riêng — không bị ô ngày giờ chen làm cắt tên. */}
      <div className='flex items-center gap-2 border-b pb-3'>
        <span className='bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full'>
          <UserRound className='size-4' />
        </span>
        <div className='min-w-0'>
          <p className='text-muted-foreground text-xs'>Người tạo</p>
          <p className='truncate text-sm font-semibold'>{creatorName}</p>
        </div>
      </div>

      <Field label='Thời gian'>
        {locked ? (
          <span className='text-sm'>{formatCountDateTime(count?.countDate)}</span>
        ) : (
          <>
            {/* BE 19/11 (L9): ngày chứng từ lùi tối đa 7 ngày, không ở tương lai. */}
            <DateTimeInput
              size='sm'
              className='w-full'
              aria-label='Thời gian kiểm'
              {...docDateBounds()}
              value={editor.countDate}
              onChange={(v) => v && editor.setCountDate(v)}
            />
            <DocDateIssue value={editor.countDate} />
          </>
        )}
      </Field>

      <Field label='Mã kiểm kho'>
        {/* Tự gõ được như KiotViet; để trống = hệ thống tự sinh mã KK…. */}
        {locked ? (
          <span className='flex h-8 items-center truncate text-sm font-medium'>{count?.code ?? editor.code}</span>
        ) : (
          <Input
            className='h-8'
            aria-label='Mã kiểm kho'
            value={editor.code}
            placeholder='Mã phiếu tự động'
            onChange={(e) => editor.setCode(e.target.value)}
          />
        )}
      </Field>
      <Field label='Trạng thái'>
        <span className='inline-flex items-center gap-1.5'>
          <StockCountStatusBadge status={count?.status ?? 'draft'} />
          <DqgLockedBadge doc={count} />
        </span>
      </Field>
      <Field label='Tổng SL thực tế'>
        <span className='text-base font-semibold tabular-nums'>{totalCounted.toLocaleString('vi-VN')}</span>
      </Field>
      {count?.status === 'completed' && (
        <>
          <Field label='Ngày cân bằng'>{formatCountDateTime(count.completedAt)}</Field>
          <Field label='Người cân bằng'>{count.completedByName ?? '—'}</Field>
        </>
      )}
      {count?.status === 'cancelled' && count.cancelReason && (
        <Field label='Lý do huỷ'><span className='text-sm'>{count.cancelReason}</span></Field>
      )}

      {be && (
        <div className='space-y-1'>
          <span className='text-muted-foreground text-sm'>Lý do kiểm kho <span className='text-destructive'>*</span></span>
          {readOnly ? (
            <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{editor.reason || '—'}</p>
          ) : (
            <>
              <Textarea
                rows={2}
                maxLength={1000}
                aria-label='Lý do kiểm kho'
                value={editor.reason}
                onChange={(e) => editor.setReason(e.target.value)}
              />
              {!editor.reason.trim() && <p className='text-destructive text-xs'>Nhập lý do (bắt buộc)</p>}
            </>
          )}
        </div>
      )}

      {readOnly ? (
        // Chỉ xem: ghi chú là chữ thường; không có thì thôi — không để ô trống trông như sửa được.
        editor.note && <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{editor.note}</p>
      ) : (
        <Textarea
          rows={3}
          placeholder='Ghi chú'
          aria-label='Ghi chú'
          value={editor.note}
          onChange={(e) => editor.setNote(e.target.value)}
        />
      )}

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
                      className='hover:bg-accent flex w-full items-center gap-1 px-3 py-1.5 text-start text-sm'
                      onClick={() => onPickRecent(r)}
                    >
                      <span className='truncate'>{r.drugName}</span>
                      {/* Số thực tế đã đếm của thuốc, như "(1)" bên KiotViet. */}
                      <span className='text-muted-foreground shrink-0 tabular-nums'>
                        ({countedOf(r.drugId)?.toLocaleString('vi-VN') ?? '—'})
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>
        </div>
      )}

      {(showActions ?? !readOnly) && <div className='mt-auto'>{actions}</div>}
    </aside>
  )
}
