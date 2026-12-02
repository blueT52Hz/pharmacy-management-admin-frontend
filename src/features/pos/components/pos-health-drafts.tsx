import { HeartPulse, Plus, Trash2 } from 'lucide-react'
import { MAX_ORDER_HEALTH_RECORDS, type OrderHealthDraft } from '@/api/contract'
import { useForWhomLabels, useHealthRecords } from '@/api/hooks/use-health-records'
import { useCan } from '@/hooks/use-can'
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
 */
export function PosHealthDrafts({ disabled }: { disabled?: boolean }) {
  const canCreate = useCan('health-record:create')
  const drafts = useCartStore((s) => s.healthDrafts)
  const consent = useCartStore((s) => s.healthConsent) ?? false
  const patch = useCartStore((s) => s.patch)
  const { customerId, lookupPhone } = usePosHealthContext()
  const { data: labels } = useForWhomLabels(customerId, lookupPhone)
  const { data: records } = useHealthRecords(customerId, lookupPhone)

  if (!canCreate || !healthDraftsSupported()) return null
  const list = drafts ?? []
  const setList = (next: OrderHealthDraft[]) => patch({ healthDrafts: next.length > 0 ? next : undefined })
  const askConsent = list.length > 0 && needsHealthConsent(records)

  if (list.length === 0) {
    return (
      <Button type='button' variant='outline' size='sm' disabled={disabled} onClick={() => setList([EMPTY_DRAFT])}>
        <HeartPulse className='size-4' /> Khai bệnh sử
      </Button>
    )
  }

  return (
    <div className='bg-card space-y-3 rounded-lg border p-3 shadow-sm'>
      <div className='flex items-center gap-2 text-sm font-semibold'>
        <HeartPulse className='text-primary size-4' /> Khai bệnh sử trong đơn
        <span className='text-muted-foreground text-xs font-normal'>({list.length}/{MAX_ORDER_HEALTH_RECORDS})</span>
      </div>
      {list.map((d, i) => (
        <div key={i} className='space-y-1 rounded-md border border-dashed p-2'>
          <HealthRecordFields value={d} labels={labels} records={records} disabled={disabled}
            onChange={(v) => setList(list.map((x, j) => (j === i ? v : x)))} />
          <div className='flex justify-end'>
            <Button type='button' variant='ghost' size='sm' className='text-muted-foreground h-7 text-xs' disabled={disabled}
              onClick={() => setList(list.filter((_, j) => j !== i))}>
              <Trash2 className='size-3.5' /> Bỏ bản này
            </Button>
          </div>
        </div>
      ))}
      {list.length < MAX_ORDER_HEALTH_RECORDS && (
        <Button type='button' variant='outline' size='sm' disabled={disabled} onClick={() => setList([...list, EMPTY_DRAFT])}>
          <Plus className='size-4' /> Thêm bản
        </Button>
      )}
      {askConsent && (
        <div className='space-y-1'>
          <HealthConsentField checked={consent} disabled={disabled} onChange={(v) => patch({ healthConsent: v })} />
          {!consent && <p className='text-destructive text-xs'>Cần tích đồng ý trước khi thanh toán</p>}
        </div>
      )}
    </div>
  )
}
