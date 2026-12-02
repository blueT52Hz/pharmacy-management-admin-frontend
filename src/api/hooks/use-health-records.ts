import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AttachOrderCustomerInput, CreateHealthRecordInput, InvalidateHealthRecordInput,
} from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import {
  beAttachOrderCustomer, beCreateHealthRecord, beForWhomLabels, beInvalidateHealthRecord, beListHealthRecords,
} from '@/api/health-record-be-api'
import { useCan } from '@/hooks/use-can'
import { useBranchStore } from '@/stores/branch-store'

/** Bệnh sử dưới tiền tố riêng: ghi/đánh dấu xong chỉ làm mới đúng khách, không kéo theo danh sách KH. */
const KEY = ['health-records']

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/**
 * Bệnh sử và nhãn "Mua cho" chỉ có ở bản BE thật (domain `customer`) và khi người dùng có `health-record:read`.
 * Truy vấn lỗi (403 khách chưa liên kết, mạng...) không thử lại và không báo toast: UI tự ẩn khối bệnh sử.
 */
export function useHealthRecordsEnabled(): boolean {
  const canRead = useCan('health-record:read')
  return canRead && isRealDomain('customer')
}

/** `lookupPhone`: SĐT khách gõ trọn ở quầy, để xem bệnh sử của khách chưa liên kết chi nhánh. */
export function useHealthRecords(customerId: string | undefined, lookupPhone?: string | null) {
  const enabled = useHealthRecordsEnabled()
  return useQuery({
    queryKey: [...KEY, 'list', customerId, lookupPhone ?? null],
    enabled: enabled && Boolean(customerId),
    retry: false,
    // Mỗi lần tải là một lần BE ghi nhật ký xem bệnh sử: không tự tải lại khi quay lại cửa sổ.
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: () => beListHealthRecords(customerId!, lookupPhone),
  })
}

/** Gợi ý nhãn "Mua cho" của khách (lỗi thì trả rỗng: ô vẫn gõ tự do được). */
export function useForWhomLabels(customerId: string | undefined, lookupPhone?: string | null) {
  const enabled = useHealthRecordsEnabled()
  return useQuery({
    queryKey: [...KEY, 'labels', customerId, lookupPhone ?? null],
    enabled: enabled && Boolean(customerId),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: () => beForWhomLabels(customerId!, lookupPhone),
  })
}

/** Khai thêm một bản cho khách có sẵn. Tài khoản toàn chuỗi bắt buộc gửi chi nhánh (BE 400 nếu thiếu). */
export function useCreateHealthRecord(customerId: string, lookupPhone?: string | null) {
  const qc = useQueryClient()
  const workingBranchId = useBranchStore((s) => s.selectedBranchId)
  return useMutation({
    mutationFn: (input: CreateHealthRecordInput) =>
      beCreateHealthRecord(customerId, input, { lookupPhone, branchId: workingBranchId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: handledByCaller,
  })
}

/** Đánh dấu "không còn đúng" kèm lý do bắt buộc. */
export function useInvalidateHealthRecord() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: InvalidateHealthRecordInput }) =>
      beInvalidateHealthRecord(id, input),
    // Cả khi lỗi 1903 (người khác vừa đánh dấu): làm mới để thấy trạng thái thật.
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: handledByCaller,
  })
}

/** Gắn SĐT cho đơn khách lẻ: làm mới đơn, khách (danh sách, lịch sử bán) và bệnh sử (bản chuyển về khách). */
export function useAttachOrderCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, input }: { orderId: string; input: AttachOrderCustomerInput }) =>
      beAttachOrderCustomer(orderId, input),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['sales-orders'] }),
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: KEY }),
      ]),
    onError: handledByCaller,
  })
}
