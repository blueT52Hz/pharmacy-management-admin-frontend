import { z } from 'zod'
import {
  type CreateHealthRecordInput, type HealthRecord, type InvalidateHealthRecordInput,
} from '@/api/contract'
import { normalizeVnPhone } from './be-order-payload'

/**
 * Bệnh sử BE (`/customer/:id/health-record`, `/health-record/:id/invalidate`) <-> `HealthRecord` của FE.
 * Payload chỉ gồm đúng trường DTO của BE (`forbidNonWhitelisted` -> 400 nếu thừa).
 */
export const beHealthRecordSchema = z.object({
  id: z.string(),
  forWhom: z.string(),
  content: z.string(),
  createdAt: z.string(),
  branchId: z.string(),
  branchName: z.string(),
  createdByName: z.string().nullish(),
  orderId: z.string().nullish(),
  invalidated: z.boolean(),
  invalidatedAt: z.string().nullish(),
  invalidReason: z.string().nullish(),
  invalidatedByName: z.string().nullish(),
})

export const toFeHealthRecord = (raw: z.infer<typeof beHealthRecordSchema>): HealthRecord => ({
  id: raw.id,
  forWhom: raw.forWhom,
  content: raw.content,
  createdAt: raw.createdAt,
  branchId: raw.branchId,
  branchName: raw.branchName,
  createdByName: raw.createdByName ?? '',
  orderId: raw.orderId ?? null,
  invalidated: raw.invalidated,
  invalidatedAt: raw.invalidatedAt ?? null,
  invalidReason: raw.invalidReason ?? null,
  invalidatedByName: raw.invalidatedByName ?? null,
})

/**
 * Query `lookupPhone`: chỉ gửi khi chuẩn hoá được thành SĐT VN hợp lệ (BE trả 400 nếu sai dạng). Dùng cho khách
 * chưa liên kết chi nhánh ("tra cứu tại quầy"); khách đã ở chi nhánh thì BE bỏ qua giá trị này.
 */
export const toLookupPhoneParam = (phone?: string | null): { lookupPhone?: string } => {
  const normalized = normalizeVnPhone(phone)
  return normalized ? { lookupPhone: normalized } : {}
}

/** Body `POST /customer/:id/health-record`: forWhom, content, consent (chỉ gửi khi tích), lookupPhone, branchId. */
export function toBeHealthRecordCreate(
  input: CreateHealthRecordInput,
  extra: { lookupPhone?: string | null; branchId?: string | null }
) {
  return {
    forWhom: input.forWhom.trim(),
    content: input.content.trim(),
    ...(input.consent ? { consent: true } : {}),
    ...toLookupPhoneParam(extra.lookupPhone),
    ...(extra.branchId ? { branchId: extra.branchId } : {}),
  }
}

/** Body `POST /health-record/:id/invalidate`: chỉ `reason`. */
export const toBeHealthRecordInvalidate = (input: InvalidateHealthRecordInput) => ({
  reason: input.reason.trim(),
})
