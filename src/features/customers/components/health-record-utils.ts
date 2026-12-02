import type { HealthRecord } from '@/api/contract'

/** So khớp nhãn "Mua cho" không phân biệt hoa thường và khoảng trắng hai đầu (BE gộp nhãn cùng cách). */
export const sameForWhom = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Khách đã đồng ý lưu thông tin sức khoẻ hay chưa, suy từ danh sách bệnh sử: BE không cho khai bản nào khi chưa
 * có đồng ý, nên có ít nhất một bản (kể cả đã đánh dấu không còn đúng) nghĩa là đã đồng ý. Khách lẻ, danh sách chưa
 * tải được hoặc rỗng thì coi là chưa biết và hỏi đồng ý (tích thừa không gây hại).
 */
export const needsHealthConsent = (records: HealthRecord[] | undefined): boolean => !records || records.length === 0

/** Bản đang còn đúng, mới nhất, của một nhãn "Mua cho" (danh sách BE đã sắp mới nhất trước). */
export const latestValidRecord = (records: HealthRecord[] | undefined, forWhom: string): HealthRecord | undefined =>
  forWhom.trim() ? records?.find((r) => !r.invalidated && sameForWhom(r.forWhom, forWhom)) : undefined

/** Gom theo nhãn: nhóm có bản mới nhất đứng đầu (thứ tự xuất hiện đầu tiên trong danh sách mới nhất trước). */
export function groupByForWhom(records: HealthRecord[]): { forWhom: string; records: HealthRecord[] }[] {
  const groups: { forWhom: string; records: HealthRecord[] }[] = []
  for (const r of records) {
    const g = groups.find((x) => sameForWhom(x.forWhom, r.forWhom))
    if (g) g.records.push(r)
    else groups.push({ forWhom: r.forWhom, records: [r] })
  }
  return groups
}

/** Thông báo cho lỗi thường gặp khi khai/xem bệnh sử; mã lạ dùng nguyên câu của BE. */
export function healthErrorMessage(code: string | undefined, message: string | undefined, fallback: string): string {
  if (code === 'HEALTH_CONSENT_REQUIRED') return 'Cần tích "Khách đồng ý lưu thông tin sức khỏe" trước khi khai bệnh sử'
  if (code === 'FORBIDDEN') return message ?? 'Khách chưa có ở chi nhánh này: nhập đúng trọn SĐT khách để xem bệnh sử'
  return message ?? fallback
}
