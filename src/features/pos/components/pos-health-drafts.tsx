import { useState } from 'react'
import { ChevronDown, ChevronRight, HeartPulse, Plus, Trash2 } from 'lucide-react'
import { MAX_ORDER_HEALTH_RECORDS, type OrderHealthDraft } from '@/api/contract'
import { useForWhomLabels, useHealthRecords } from '@/api/hooks/use-health-records'
import { useCan } from '@/hooks/use-can'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { HealthConsentField } from '@/features/customers/components/health-consent-field'
import { HealthRecordFields } from '@/features/customers/components/health-record-fields'
import { needsHealthConsent } from '@/features/customers/components/health-record-utils'
import { useCartStore } from '@/stores/cart-store'
import { healthDraftsSupported, usePosHealthContext } from '../lib/use-pos-health-context'

const EMPTY_DRAFT: OrderHealthDraft = { forWhom: '', content: '' }

/**
 * Khối "Khai bệnh sử" ngay trong đơn (cần `health-record:create`): tối đa 10 bản `{Mua cho, Nội dung}` gửi cùng đơn.
 * Khách lẻ vẫn khai được (bản được gắn vào khách khi sau này gắn SĐT cho đơn). Ô đồng ý hiện khi khách chưa đồng ý
 * hoặc là khách lẻ, và bắt buộc tích khi có bản khai. Giỏ lưu ở cart-store, xoá sau khi đơn được lập.
 *
 * Được GHIM ở đáy cột giỏ hàng (trên ô ghi chú), không nằm trong danh sách hàng cuộn được: giỏ dài cũng không làm
 * khối bị đẩy ra khỏi màn. Thu gọn được; tiêu đề luôn báo còn thiếu gì để người bán không phải mở ra mới biết.
 */
export function PosHealthDrafts({ disabled }: { disabled?: boolean }) {
  const canCreate = useCan('health-record:create')
  const drafts = useCartStore((s) => s.healthDrafts)
  const consent = useCartStore((s) => s.healthConsent) ?? false
  const patch = useCartStore((s) => s.patch)
  const { customerId, lookupPhone } = usePosHealthContext()
  const { data: labels } = useForWhomLabels(customerId, lookupPhone)
  const { data: records } = useHealthRecords(customerId, lookupPhone)
  const [open, setOpen] = useState(true)

  if (!canCreate || !healthDraftsSupported()) return null
  const list = drafts ?? []
  const setList = (next: OrderHealthDraft[]) => patch({ healthDrafts: next.length > 0 ? next : undefined })
  const askConsent = list.length > 0 && needsHealthConsent(records)

  if (list.length === 0) {
    return (
      <Button type='button' variant='outline' disabled={disabled} onClick={() => { setOpen(true); setList([EMPTY_DRAFT]) }}
        className='text-muted-foreground h-auto w-full shrink-0 justify-start border-dashed py-2 font-normal'>
        <HeartPulse className='text-primary size-4' />
        <span className='text-foreground font-medium'>Khai bệnh sử</span>
        <span className='text-xs'>dị ứng, bệnh nền, thuốc đang dùng, mua cho ai</span>
      </Button>
    )
  }

  const incomplete = list.some((d) => !d.forWhom.trim() || !d.content.trim())
  // Một chip trạng thái duy nhất, ưu tiên cái chặn thanh toán.
  const status = incomplete ? 'Thiếu thông tin' : askConsent && !consent ? 'Chưa đồng ý' : null

  return (
    <div className='bg-card border-s-primary/70 shrink-0 rounded-lg border border-s-[3px] shadow-sm'>
      <div className='flex items-center gap-2 px-3 py-2 text-sm font-semibold'>
        <button type='button' className='flex min-w-0 items-center gap-2 text-start' aria-expanded={open}
          onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronDown className='size-4 shrink-0' /> : <ChevronRight className='size-4 shrink-0' />}
          <HeartPulse className='text-primary size-4 shrink-0' />
          <span className='truncate'>Khai bệnh sử trong đơn</span>
          <span className='text-muted-foreground text-xs font-normal'>({list.length}/{MAX_ORDER_HEALTH_RECORDS})</span>
        </button>
        {status && (
          <span className='bg-destructive/10 text-destructive rounded px-1.5 py-0.5 text-xs font-medium'>{status}</span>
        )}
        {open && list.length < MAX_ORDER_HEALTH_RECORDS && (
          <Button type='button' variant='ghost' size='sm' className='ms-auto h-7 px-2 text-xs' disabled={disabled}
            onClick={() => setList([...list, EMPTY_DRAFT])}>
            <Plus className='size-3.5' /> Thêm bản
          </Button>
        )}
      </div>

      {open && (
        <div className='max-h-[40vh] space-y-2 overflow-y-auto border-t p-3'>
          {list.map((d, i) => (
            <div key={i} className='flex items-start gap-2 rounded-md border border-dashed p-2'>
              {/* Nhiều bản thì đánh số để phân biệt, khỏi nhầm khi bỏ một bản. */}
              {list.length > 1 && (
                <span className='bg-primary/10 text-primary mt-5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold'>
                  {i + 1}
                </span>
              )}
              <div className='min-w-0 flex-1'>
                <HealthRecordFields compact value={d} labels={labels} records={records} disabled={disabled}
                  onChange={(v) => setList(list.map((x, j) => (j === i ? v : x)))} />
              </div>
              <Button type='button' variant='ghost' size='icon' className='text-muted-foreground mt-5 size-8 shrink-0'
                disabled={disabled} title='Bỏ bản này' aria-label='Bỏ bản này'
                onClick={() => setList(list.filter((_, j) => j !== i))}>
                <Trash2 className='size-4' />
              </Button>
            </div>
          ))}
          {askConsent && (
            // Một hàng: ô tích bên trái, lời nhắc đỏ bên phải (chưa tích thì cả hàng ngả đỏ nhẹ).
            <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-2 py-1.5',
              consent ? 'bg-muted/50' : 'bg-destructive/5 ring-destructive/30 ring-1')}>
              <HealthConsentField checked={consent} disabled={disabled} onChange={(v) => patch({ healthConsent: v })} />
              {!consent && <p className='text-destructive ms-auto text-xs font-medium'>Cần tích đồng ý trước khi thanh toán</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
