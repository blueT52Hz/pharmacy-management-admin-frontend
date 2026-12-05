import type { ReactNode } from 'react'
import type { DisposalDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { DateTimeInput } from '@/components/date-time-input'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { DisposalStaffSelect } from '../components/disposal-staff-select'
import { DisposalStatusBadge } from '../components/disposal-status-badge'
import { money } from '../components/disposals-columns'
import type { DisposalEditor } from './use-disposal-editor'
import { docDateBounds } from '@/lib/doc-date-window'
import { DocDateIssue } from '@/components/stock-doc/doc-date-issue'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

type Props = {
  doc: DisposalDetail | undefined
  editor: DisposalEditor
  branchId: string | null
  readOnly: boolean
  actions: ReactNode
}

/** Một dòng nhãn | ô: cùng lưới, cùng chiều cao để mọi ô thẳng hàng. Nhãn rộng hơn bản nội bộ vì "Người xuất huỷ". */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid min-h-8 grid-cols-[6.5rem_1fr] items-start gap-2 text-sm'>
      <span className='text-muted-foreground leading-8'>{label}</span>
      <div className='min-w-0'>{children}</div>
    </div>
  )
}

/** Giá trị chỉ xem: cùng chiều cao với ô nhập để bố cục không nhảy khi chuyển trạng thái. */
const Value = ({ children }: { children: ReactNode }) => (
  <span className='flex h-8 items-center truncate font-medium'>{children}</span>
)

function Total({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className='flex items-baseline justify-between gap-3 text-sm'>
      <span className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
      <span className={strong ? 'text-primary text-lg font-bold tabular-nums' : 'font-medium tabular-nums'}>{value}</span>
    </div>
  )
}

/** Panel phải (KiotViet): thông tin phiếu, tổng kết, ghi chú, thao tác ở đáy. */
export function DisposalSidePanel({ doc, editor, branchId, readOnly, actions }: Props) {
  const h = editor.header
  // Chế độ BE: thêm ô Lý do bắt buộc, đơn giá nháp là tạm tính (giá vốn chốt lúc hoàn thành).
  const real = isRealDomain('disposal')
  const totalQty = editor.groups.reduce((s, g) => s + g.total, 0)

  return (
    <aside data-tour='disposals-editor-panel' className='bg-card flex min-h-0 w-full flex-col rounded-md border lg:w-[22rem]'>
      <header className='flex items-center justify-between gap-2 border-b px-4 py-3'>
        <h3 className='text-sm font-semibold'>Thông tin phiếu</h3>
        <span className='inline-flex items-center gap-1.5'>
          <DisposalStatusBadge status={doc?.status ?? 'draft'} />
          <DqgLockedBadge doc={doc} />
        </span>
      </header>

      <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4'>
        <div className='space-y-2.5'>
          <Field label='Người xuất huỷ'>
            {readOnly ? <Value>{doc?.issuerName || '-'}</Value> : (
              <DisposalStaffSelect branchId={branchId} ariaLabel='Người xuất huỷ' placeholder='Chọn người xuất huỷ'
                value={h.issuerId} onChange={(issuerId) => editor.setHeader({ issuerId })} />
            )}
          </Field>
          <Field label='Thời gian'>
            {readOnly ? <Value>{formatDocDateTime(doc?.disposedAt)}</Value> : (
              <>
                {/* BE 19/11 (L9): ngày chứng từ lùi tối đa 7 ngày, không ở tương lai. */}
                <DateTimeInput size='sm' className='w-full' aria-label='Thời gian xuất huỷ'
                  {...docDateBounds()}
                  value={h.disposedAt} onChange={(v) => v && editor.setHeader({ disposedAt: v })} />
                <DocDateIssue value={h.disposedAt} />
              </>
            )}
          </Field>
        </div>

        <div className='space-y-2.5 border-t pt-4'>
          <Field label='Mã phiếu'>
            {/* Tự gõ được như KiotViet; để trống = hệ thống tự sinh mã XH…. */}
            {readOnly ? <Value>{doc?.code}</Value> : (
              <Input className='h-8' aria-label='Mã xuất huỷ' value={h.code} placeholder='Mã phiếu tự động'
                onChange={(e) => editor.setHeader({ code: e.target.value })} />
            )}
          </Field>
          {doc?.status === 'completed' && (
            <Field label='Hoàn thành'><Value>{formatDocDateTime(doc.completedAt)}</Value></Field>
          )}
        </div>

        {/* Tổng kết tách khối riêng — con số người dùng nhìn trước khi bấm Hoàn thành. */}
        <div data-tour='disposals-editor-summary' className='bg-muted/40 space-y-1.5 rounded-md border px-3 py-2.5'>
          <Total label='Số mặt hàng' value={money(editor.groups.length)} />
          <Total label='Tổng SL huỷ' value={money(totalQty)} />
          <div className='border-t pt-1.5'>
            <Total label={real && doc?.status !== 'completed' ? 'Giá trị huỷ (tạm tính)' : 'Tổng giá trị huỷ'} value={money(editor.totalValue)} strong />
          </div>
        </div>

        {real && (
          <div className='space-y-1.5'>
            <span className='text-muted-foreground text-sm'>Lý do <span className='text-destructive'>*</span></span>
            {readOnly ? (
              <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{doc?.reason || '-'}</p>
            ) : (
              <Textarea rows={2} aria-label='Lý do xuất huỷ' maxLength={1000} className='resize-none' placeholder='Lý do xuất huỷ (bắt buộc)'
                value={h.reason} onChange={(e) => editor.setHeader({ reason: e.target.value })} />
            )}
            {doc?.cancelReason && <p className='text-destructive text-xs'>Lý do huỷ phiếu: {doc.cancelReason}</p>}
          </div>
        )}

        {readOnly ? (
          // Chỉ xem: ghi chú là chữ thường; không có thì thôi.
          h.note && <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{h.note}</p>
        ) : (
          <Textarea rows={3} placeholder='Ghi chú (lý do huỷ…)' aria-label='Ghi chú' maxLength={500} className='resize-none'
            value={h.note} onChange={(e) => editor.setHeader({ note: e.target.value })} />
        )}

        {/* Phiếu BE không vào hàng đợi liên thông DQG (DQG giữ mock). */}
        {!real && doc?.status === 'completed' && <DqgStatusBlock docType='stock_out' docId={doc.id} />}
      </div>

      <footer data-tour='disposals-editor-actions' className='border-t px-4 py-3 empty:hidden'>{actions}</footer>
    </aside>
  )
}
