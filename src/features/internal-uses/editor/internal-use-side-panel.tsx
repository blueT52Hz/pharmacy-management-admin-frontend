import type { ReactNode } from 'react'
import type { InternalUseDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { DateTimeInput } from '@/components/date-time-input'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { InternalUseStatusBadge } from '../components/internal-use-status-badge'
import { InternalUseTypeSelect } from '../components/internal-use-type-select'
import { money } from '../components/internal-uses-columns'
import { StaffSelect } from '../components/staff-select'
import { REASON_MAX, type InternalUseEditor } from './use-internal-use-editor'
import { docDateBounds } from '@/lib/doc-date-window'
import { DocDateIssue } from '@/components/stock-doc/doc-date-issue'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

type Props = {
  doc: InternalUseDetail | undefined
  editor: InternalUseEditor
  branchId: string | null
  readOnly: boolean
  actions: ReactNode
}

/** Một dòng nhãn | ô: cùng lưới, cùng chiều cao để mọi ô thẳng hàng. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid min-h-8 grid-cols-[5.75rem_1fr] items-start gap-2 text-sm'>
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
export function InternalUseSidePanel({ doc, editor, branchId, readOnly, actions }: Props) {
  const h = editor.header
  const real = isRealDomain('internal-use')
  const totalQty = editor.groups.reduce((s, g) => s + g.total, 0)

  return (
    <aside data-tour='internal-uses-editor-panel' className='bg-card flex min-h-0 w-full flex-col rounded-md border lg:w-[22rem]'>
      <header className='flex items-center justify-between gap-2 border-b px-4 py-3'>
        <h3 className='text-sm font-semibold'>Thông tin phiếu</h3>
        <span className='inline-flex items-center gap-1.5'>
          <InternalUseStatusBadge status={doc?.status ?? 'draft'} />
          <DqgLockedBadge doc={doc} />
        </span>
      </header>

      <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4'>
        <div className='space-y-2.5'>
          <Field label='Người xuất'>
            {readOnly ? <Value>{doc?.issuerName || '-'}</Value> : (
              <StaffSelect branchId={branchId} ariaLabel='Người xuất' placeholder='Chọn người xuất'
                value={h.issuerId} onChange={(issuerId) => editor.setHeader({ issuerId })} />
            )}
          </Field>
          <Field label='Người nhận'>
            {readOnly ? <Value>{doc?.receiverName || '-'}</Value> : (
              <StaffSelect branchId={branchId} allowClear ariaLabel='Người nhận' placeholder='Chọn người nhận'
                value={h.receiverId} onChange={(receiverId) => editor.setHeader({ receiverId })} />
            )}
          </Field>
          <Field label='Thời gian'>
            {readOnly ? <Value>{formatDocDateTime(doc?.usedAt)}</Value> : (
              <>
                {/* BE 19/11 (L9): ngày chứng từ lùi tối đa 7 ngày, không ở tương lai. */}
                <DateTimeInput size='sm' className='w-full' aria-label='Thời gian xuất'
                  {...docDateBounds()}
                  value={h.usedAt} onChange={(v) => v && editor.setHeader({ usedAt: v })} />
                <DocDateIssue value={h.usedAt} />
              </>
            )}
          </Field>
        </div>

        <div data-tour='internal-uses-editor-code-type' className='space-y-2.5 border-t pt-4'>
          <Field label='Mã phiếu'>
            {/* Tự gõ được như KiotViet; để trống = hệ thống tự sinh mã XNB…. */}
            {readOnly ? <Value>{doc?.code ?? ''}</Value> : (
              <Input className='h-8' aria-label='Mã xuất dùng nội bộ' value={h.code} placeholder='Mã phiếu tự động'
                onChange={(e) => editor.setHeader({ code: e.target.value })} />
            )}
          </Field>
          <Field label='Loại xuất'>
            {readOnly ? <Value>{doc?.typeName ?? '-'}</Value> : (
              <InternalUseTypeSelect value={h.typeId} onChange={(typeId) => editor.setHeader({ typeId })} />
            )}
          </Field>
          {doc?.status === 'completed' && (
            <Field label='Hoàn thành'><Value>{formatDocDateTime(doc.completedAt)}</Value></Field>
          )}
        </div>

        {/* Tổng kết tách khối riêng — con số người dùng nhìn trước khi bấm Hoàn thành. */}
        <div data-tour='internal-uses-editor-summary' className='bg-muted/40 space-y-1.5 rounded-md border px-3 py-2.5'>
          <Total label='Số mặt hàng' value={money(editor.groups.length)} />
          <Total label='Tổng SL xuất' value={money(totalQty)} />
          <div className='border-t pt-1.5'>
            <Total label='Tổng giá trị' value={money(editor.totalValue)} strong />
          </div>
        </div>

        {real && (
          // BE bắt buộc lý do xuất (≤1000), điền sẵn theo loại.
          <div className='space-y-1'>
            <label className='text-muted-foreground text-sm' htmlFor='iu-reason'>Lý do <span className='text-destructive'>*</span></label>
            {readOnly ? (
              <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{h.reason || '-'}</p>
            ) : (
              <>
                <Textarea id='iu-reason' rows={2} maxLength={REASON_MAX} className='resize-none' value={h.reason}
                  aria-invalid={editor.reasonInvalid} onChange={(e) => editor.setHeader({ reason: e.target.value })} />
                <p className='text-muted-foreground text-end text-xs'>{h.reason.length}/{REASON_MAX}</p>
              </>
            )}
          </div>
        )}

        {readOnly ? (
          // Chỉ xem: ghi chú là chữ thường; không có thì thôi.
          h.note && <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{h.note}</p>
        ) : (
          <Textarea rows={3} placeholder='Ghi chú' aria-label='Ghi chú' maxLength={500} className='resize-none'
            value={h.note} onChange={(e) => editor.setHeader({ note: e.target.value })} />
        )}

        {doc?.status === 'cancelled' && doc.cancelReason && (
          <p className='text-destructive text-sm'>Lý do huỷ: <span className='text-foreground'>{doc.cancelReason}</span></p>
        )}

        {doc?.status === 'completed' && !real && <DqgStatusBlock docType='stock_out' docId={doc.id} />}
      </div>

      <footer data-tour='internal-uses-editor-actions' className='border-t px-4 py-3 empty:hidden'>{actions}</footer>
    </aside>
  )
}
