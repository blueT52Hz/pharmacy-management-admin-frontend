import { useQuery } from '@tanstack/react-query'
import { beGetHealthSummary } from '@/api/health-record-be-api'
import { useHealthRecordsEnabled } from '@/api/hooks/use-health-records'

/**
 * Tóm tắt sức khỏe AI của khách. Dùng `useQuery` (không Suspense) để POS không bị chặn khi LLM chậm.
 * Bật khi domain `customer` là BE thật, có `health-record:read` (cùng điều kiện với bệnh sử) và có khách.
 * Không thử lại, không tải lại khi quay lại cửa sổ: mỗi lần gọi BE ghi nhật ký xem và có thể tốn một lần gọi LLM.
 * Lỗi (403, 5xx, mạng) để UI tự ẩn thẻ, không toast.
 */
export function useHealthSummary(customerId: string | undefined, lookupPhone?: string | null) {
  const enabled = useHealthRecordsEnabled()
  return useQuery({
    queryKey: ['health-records', 'summary', customerId, lookupPhone ?? null],
    enabled: enabled && Boolean(customerId),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: () => beGetHealthSummary(customerId!, lookupPhone),
  })
}
