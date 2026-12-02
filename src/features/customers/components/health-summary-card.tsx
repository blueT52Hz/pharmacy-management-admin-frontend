import { Sparkles } from 'lucide-react'
import { useHealthSummary } from '@/api/hooks/use-health-summary'
import { Skeleton } from '@/components/ui/skeleton'
import { HealthSummarySubjectBlock } from './health-summary-subject-block'

type Props = { customerId: string | undefined; lookupPhone?: string | null }

/**
 * Thẻ AI tóm tắt sức khỏe, đặt TRÊN danh sách bệnh sử gốc (danh sách luôn hiện và dùng được bên dưới).
 * Chỉ hiện khi BE trả `READY`. `EMPTY`, `UNAVAILABLE`, lỗi (403, 5xx...), thiếu quyền hay bản mock đều không hiện
 * gì (query đã tắt/không báo lỗi). Đang tải chỉ hiện skeleton nhỏ, không chặn thao tác nào ở POS.
 */
export function HealthSummaryCard({ customerId, lookupPhone }: Props) {
  const { data, isLoading } = useHealthSummary(customerId, lookupPhone)

  if (isLoading) return <Skeleton className='mb-3 h-16 w-full' />
  if (!data || data.status !== 'READY') return null

  return (
    <div className='bg-primary/5 mb-3 space-y-3 rounded-md border p-3'>
      <div className='text-primary flex items-center gap-1.5 text-sm font-semibold'>
        <Sparkles className='size-4' /> Tóm tắt sức khỏe (AI)
      </div>
      {data.summary.subjects.map((s, i) => <HealthSummarySubjectBlock key={`${i}-${s.label}`} subject={s} />)}
      <p className='text-muted-foreground text-xs italic'>Tóm tắt do AI tạo, kiểm tra bản ghi gốc trước khi tư vấn</p>
    </div>
  )
}
