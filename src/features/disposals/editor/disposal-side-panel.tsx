import type { ReactNode } from 'react'
import type { DisposalDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { BeMissingNote } from '@/components/be-missing'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { DisposalStaffSelect } from '../components/disposal-staff-select'
import { DisposalStatusBadge } from '../components/disposal-status-badge'
import { money } from '../components/disposals-columns'
import type { DisposalEditor } from './use-disposal-editor'

type Props = {
  doc: DisposalDetail | undefined
  editor: DisposalEditor
  branchId: string | null
  readOnly: boolean
  actions: ReactNode
}

/** Một dòng nhãn | ô: cùng lưới, cùng chiều cao để mọi ô thẳng hàng. Nhãn rộng hơn bản nội bộ vì "Người xuất hủy". */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid min-h-8 grid-cols-[6.5rem_1fr] items-center gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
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
  // Chế độ BE: người xuất/mã/ngày khoá (BE tự sinh), thêm ô Lý do bắt buộc, đơn giá nháp là tạm tính.
  const real = isRealDomain('disposal')
  const totalQty = editor.groups.reduce((s, g) => s + g.total, 0)

  return (
    <aside className='bg-card flex min-h-0 w-full flex-col rounded-md border lg:w-[22rem]'>
      <header className='flex items-center justify-between gap-2 border-b px-4 py-3'>
        <h3 className='text-sm font-semibold'>Thông tin phiếu</h3>
        <DisposalStatusBadge status={doc?.status ?? 'draft'} />
      </header>

      <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4'>
        <div className='space-y-2.5'>
          <Field label='Người xuất hủy'>
            {real ? (
              <><Input className='h-8' disabled aria-label='Người xuất hủy' placeholder='Chọn người xuất hủy' /><BeMissingNote /></>
            ) : readOnly ? <Value>{doc?.issuerName ?? '—'}</Value> : (
              <DisposalStaffSelect branchId={branchId} ariaLabel='Người xuất hủy' placeholder='Chọn người xuất hủy'
                value={h.issuerId} onChange={(issuerId) => editor.setHeader({ issuerId })} />
            )}
          </Field>
          <Field label='Thời gian'>
            {real ? (
              <Input className='h-8 w-full min-w-0 px-2 text-sm' disabled aria-label='Thời gian xuất hủy'
                title='BE lấy thời điểm lập phiếu' value={doc ? formatDocDateTime(doc.disposedAt) : ''} placeholder='Lúc lập phiếu' />
            ) : readOnly ? <Value>{formatDocDateTime(doc?.disposedAt)}</Value> : (
              <Input type='datetime-local' aria-label='Thời gian xuất hủy' className='h-8 w-full min-w-0 px-2 text-sm'
                value={h.disposedAt} onChange={(e) => e.target.value && editor.setHeader({ disposedAt: e.target.value })} />
            )}
          </Field>
        </div>

        <div className='space-y-2.5 border-t pt-4'>
          <Field label='Mã phiếu'>
            {/* Tự gõ được như KiotViet; để trống = hệ thống tự sinh mã XH…. */}
            {real ? (
              <Input className='h-8' disabled aria-label='Mã xuất hủy' value={doc?.code ?? ''} placeholder='Tự sinh khi lưu' />
            ) : readOnly ? <Value>{doc?.code}</Value> : (
              <Input className='h-8' aria-label='Mã xuất hủy' value={h.code} placeholder='Mã phiếu tự động'
                onChange={(e) => editor.setHeader({ code: e.target.value })} />
            )}
          </Field>
          {doc?.status === 'completed' && (
            <Field label='Hoàn thành'><Value>{formatDocDateTime(doc.completedAt)}</Value></Field>
          )}
        </div>

        {/* Tổng kết tách khối riêng — con số người dùng nhìn trước khi bấm Hoàn thành. */}
        <div className='bg-muted/40 space-y-1.5 rounded-md border px-3 py-2.5'>
          <Total label='Số mặt hàng' value={money(editor.groups.length)} />
          <Total label='Tổng SL hủy' value={money(totalQty)} />
          <div className='border-t pt-1.5'>
            <Total label={real && doc?.status !== 'completed' ? 'Giá trị hủy (tạm tính)' : 'Tổng giá trị hủy'} value={money(editor.totalValue)} strong />
          </div>
        </div>

        {real && (
          <div className='space-y-1.5'>
            <span className='text-muted-foreground text-sm'>Lý do <span className='text-destructive'>*</span></span>
            {readOnly ? (
              <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{doc?.reason || '—'}</p>
            ) : (
              <Textarea rows={2} aria-label='Lý do xuất huỷ' maxLength={1000} className='resize-none' placeholder='Lý do xuất huỷ (bắt buộc)'
                value={h.reason} onChange={(e) => editor.setHeader({ reason: e.target.value })} />
            )}
            {doc?.cancelReason && <p className='text-destructive text-xs'>Lý do hủy phiếu: {doc.cancelReason}</p>}
          </div>
        )}

        {readOnly ? (
          // Chỉ xem: ghi chú là chữ thường; không có thì thôi.
          h.note && <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{h.note}</p>
        ) : (
          <Textarea rows={3} placeholder='Ghi chú (lý do hủy…)' aria-label='Ghi chú' maxLength={500} className='resize-none'
            value={h.note} onChange={(e) => editor.setHeader({ note: e.target.value })} />
        )}

        {/* Phiếu BE không vào hàng đợi liên thông DQG (DQG giữ mock). */}
        {!real && doc?.status === 'completed' && <DqgStatusBlock docType='stock_out' docId={doc.id} />}
      </div>

      <footer className='border-t px-4 py-3 empty:hidden'>{actions}</footer>
    </aside>
  )
}
