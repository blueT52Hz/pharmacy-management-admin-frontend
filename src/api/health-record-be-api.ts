import { z } from 'zod'
import {
  attachOrderCustomerResultSchema, forWhomLabelsSchema, healthSummaryResultSchema,
  type AttachOrderCustomerInput, type AttachOrderCustomerResult, type CreateHealthRecordInput, type HealthRecord,
  type HealthSummaryResult, type InvalidateHealthRecordInput,
} from '@/api/contract'
import {
  beHealthRecordSchema, toBeHealthRecordCreate, toBeHealthRecordInvalidate, toFeHealthRecord, toLookupPhoneParam,
} from '@/api/adapters/be-health-record-adapter'
import { normalizeVnPhone } from '@/api/adapters/be-order-payload'
import { api } from '@/api/client'

/**
 * Gọi BE bệnh sử khách (`/customer/:id/health-record`, `/health-record/:id/invalidate`) và gắn SĐT đơn khách lẻ
 * (`PATCH /order/:id/customer`). Chỉ có bản BE thật, không có mock (bệnh sử là dữ liệu nhạy cảm, chỉ chạy qua BE).
 */

/** Mọi bản bệnh sử (mới nhất trước, gồm bản đã đánh dấu). Mỗi lần xem BE ghi nhật ký. */
export async function beListHealthRecords(customerId: string, lookupPhone?: string | null): Promise<HealthRecord[]> {
  const res = await api.get(`/customer/${customerId}/health-record`, { params: toLookupPhoneParam(lookupPhone) })
  return z.array(beHealthRecordSchema).parse(res.data).map(toFeHealthRecord)
}

/** Gợi ý nhãn "Mua cho" ("Bản thân" đầu). */
export async function beForWhomLabels(customerId: string, lookupPhone?: string | null): Promise<string[]> {
  const res = await api.get(`/customer/${customerId}/for-whom-labels`, { params: toLookupPhoneParam(lookupPhone) })
  return forWhomLabelsSchema.parse(res.data)
}

export async function beCreateHealthRecord(
  customerId: string,
  input: CreateHealthRecordInput,
  extra: { lookupPhone?: string | null; branchId?: string | null }
): Promise<HealthRecord> {
  const res = await api.post(`/customer/${customerId}/health-record`, toBeHealthRecordCreate(input, extra))
  return toFeHealthRecord(beHealthRecordSchema.parse(res.data))
}

/** Đánh dấu "không còn đúng" (không sửa/xoá nội dung). Đã đánh dấu rồi: 409 (1903). */
export async function beInvalidateHealthRecord(id: string, input: InvalidateHealthRecordInput): Promise<HealthRecord> {
  const res = await api.post(`/health-record/${id}/invalidate`, toBeHealthRecordInvalidate(input))
  return toFeHealthRecord(beHealthRecordSchema.parse(res.data))
}

/** Gắn SĐT (và tên nếu SĐT chưa có hồ sơ) cho đơn khách lẻ. Đơn đã có khách: 409 (1904). */
export async function beAttachOrderCustomer(
  orderId: string,
  input: AttachOrderCustomerInput
): Promise<AttachOrderCustomerResult> {
  const phone = normalizeVnPhone(input.phone)
  if (!phone) throw new Error('Số điện thoại không hợp lệ')
  const name = input.name?.trim()
  const res = await api.patch(`/order/${orderId}/customer`, { phone, ...(name ? { name } : {}) })
  return attachOrderCustomerResultSchema.parse(res.data)
}

/**
 * Tóm tắt sức khỏe AI (chỉ đọc). Mỗi lần gọi BE ghi nhật ký xem (có thể tốn một lần gọi LLM).
 * AI tắt/lỗi KHÔNG phải lỗi HTTP: BE trả 200 với `status: 'UNAVAILABLE'`.
 */
export async function beGetHealthSummary(customerId: string, lookupPhone?: string | null): Promise<HealthSummaryResult> {
  const res = await api.get(`/customer/${customerId}/health-summary`, { params: toLookupPhoneParam(lookupPhone) })
  return healthSummaryResultSchema.parse(res.data)
}
