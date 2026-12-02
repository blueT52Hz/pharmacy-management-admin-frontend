import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { CustomerListItem, HealthRecord } from '@/api/contract'
import { useForWhomLabels, useHealthRecords } from '@/api/hooks/use-health-records'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { HealthRecordFormDialog } from './health-record-form-dialog'
import { HealthRecordInvalidateDialog } from './health-record-invalidate-dialog'
import { HealthRecordList } from './health-record-list'
import { HealthSummaryCard } from './health-summary-card'
import { healthErrorMessage } from './health-record-utils'

/**
 * Tab "Bệnh sử" của khách (cần `health-record:read`; chỉ bản BE thật, xem `useHealthRecordsEnabled`). Danh sách mới
 * nhất trước, nhóm theo "Mua cho". Khai thêm cần `health-record:create`, đánh dấu "Không còn đúng" cần
 * `health-record:invalidate`. Không có sửa/xoá. Mỗi lần mở tab, BE ghi nhật ký xem bệnh sử.
 * Khách chưa liên kết chi nhánh của người xem: BE trả 403, hiện thông báo thay vì danh sách.
 */
export function CustomerHealthTab({ customer }: { customer: CustomerListItem }) {
  const canCreate = useCan('health-record:create')
  const canInvalidate = useCan('health-record:invalidate')
  const { data: records, isLoading, error } = useHealthRecords(customer.id)
  const { data: labels } = useForWhomLabels(customer.id)
  const [adding, setAdding] = useState(false)
  const [invalidating, setInvalidating] = useState<HealthRecord | null>(null)

  if (isLoading) return <Skeleton className='h-24 w-full' />
  if (error) {
    const api = getApiError(error)
    return (
      <p className='text-muted-foreground py-6 text-center text-sm'>
        {healthErrorMessage(api?.code, api?.message, 'Không tải được bệnh sử')}
      </p>
    )
  }

  return (
    <div className='space-y-3'>
      {canCreate && (
        <div className='flex justify-end'>
          <Button size='sm' onClick={() => setAdding(true)}><Plus className='size-4' /> Khai bệnh sử</Button>
        </div>
      )}
      {records && records.length > 0 ? (
        <>
          <HealthSummaryCard customerId={customer.id} />
          <HealthRecordList records={records} onInvalidate={canInvalidate ? setInvalidating : undefined} />
        </>
      ) : (
        <p className='text-muted-foreground py-6 text-center text-sm'>Chưa có bệnh sử</p>
      )}
      {canCreate && (
        <HealthRecordFormDialog open={adding} onOpenChange={setAdding} customerId={customer.id}
          labels={labels} records={records} />
      )}
      <HealthRecordInvalidateDialog record={invalidating} onClose={() => setInvalidating(null)} />
    </div>
  )
}
