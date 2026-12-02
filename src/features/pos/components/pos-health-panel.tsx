import { useState } from 'react'
import { ChevronDown, ChevronRight, HeartPulse } from 'lucide-react'
import { useHealthRecords } from '@/api/hooks/use-health-records'
import { HealthRecordList } from '@/features/customers/components/health-record-list'
import { HealthSummaryCard } from '@/features/customers/components/health-summary-card'
import { usePosHealthContext } from '../lib/use-pos-health-context'

/**
 * Bệnh sử của khách đang chọn, xem trước khi bán (gọn, thu gọn được). Chỉ HIỆN khi tải được: thiếu quyền
 * `health-record:read`, bản mock, chưa chọn khách, 403 (khách chưa liên kết chi nhánh mà SĐT không khớp) hay lỗi
 * mạng đều ẩn lặng lẽ, POS vẫn bán bình thường. Danh sách chỉ đọc (đánh dấu "không còn đúng" làm ở màn Khách hàng).
 */
export function PosHealthPanel() {
  const { customerId, lookupPhone } = usePosHealthContext()
  const { data: records } = useHealthRecords(customerId, lookupPhone)
  const [open, setOpen] = useState(true)

  if (!customerId || !records || records.length === 0) return null
  const valid = records.filter((r) => !r.invalidated).length

  return (
    <div className='bg-card rounded-lg border p-3 text-sm shadow-sm'>
      <button type='button' className='flex w-full items-center gap-2 text-start font-semibold' onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronDown className='size-4' /> : <ChevronRight className='size-4' />}
        <HeartPulse className='text-primary size-4' />
        Bệnh sử của khách
        <span className='text-muted-foreground text-xs font-normal'>({valid} còn đúng / {records.length} bản)</span>
      </button>
      {open && (
        <div className='mt-2'>
          <HealthSummaryCard customerId={customerId} lookupPhone={lookupPhone} />
          <div className='max-h-56 overflow-y-auto pe-1'>
            <HealthRecordList records={records} />
          </div>
        </div>
      )}
    </div>
  )
}
