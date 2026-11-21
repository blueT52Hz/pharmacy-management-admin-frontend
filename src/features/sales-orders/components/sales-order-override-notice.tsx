import { ShieldAlert } from 'lucide-react'
import type { InteractionOverride } from '@/api/contract'
import { useUserLookup } from '@/api/hooks/use-users'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { formatDateTime } from './sales-orders-columns'

/**
 * Dấu vết ghi đè cảnh báo tương tác nghiêm trọng của hoá đơn: ai, lúc nào, vì
 * sao, và CHÍNH XÁC các cảnh báo đã bỏ qua (warningSummaries lưu lúc đó, không
 * tra lại KB vì KB có thể đã đổi).
 */
export function SalesOrderOverrideNotice({ override }: { override: InteractionOverride }) {
  const { data: users } = useUserLookup()
  // Vai không phải owner/manager chỉ thấy chính mình trong danh sách người dùng.
  const who = override.byUserName ?? users?.find((u) => u.id === override.byUserId)?.fullName ?? 'Người dùng khác'

  return (
    <Alert variant='destructive'>
      <ShieldAlert className='size-4' />
      <AlertTitle>
        {override.manual
          ? 'Dược sĩ xác nhận đã kiểm tra tương tác thủ công'
          : override.byUserName
            ? 'Dược sĩ đã duyệt cảnh báo tương tác nghiêm trọng'
            : 'Đã ghi đè cảnh báo tương tác nghiêm trọng'}
      </AlertTitle>
      <AlertDescription className='space-y-2'>
        <p>
          <strong>{who}</strong> · {formatDateTime(override.at)}
        </p>
        <p>
          <span className='font-medium'>Lý do: </span>
          {override.reason}
        </p>
        <div>
          <p className='font-medium'>Cảnh báo đã bỏ qua:</p>
          <ul className='list-disc space-y-1 ps-5'>
            {override.warningSummaries.map((s, i) => (
              <li key={`${override.warningIds[i] ?? i}`}>{s}</li>
            ))}
          </ul>
        </div>
      </AlertDescription>
    </Alert>
  )
}
