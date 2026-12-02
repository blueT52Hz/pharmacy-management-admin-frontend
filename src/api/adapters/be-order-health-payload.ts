import {
  HEALTH_CONTENT_MAX, HEALTH_FOR_WHOM_MAX, MAX_ORDER_HEALTH_RECORDS, type OrderHealthDraft,
} from '@/api/contract'

/**
 * Bản khai trong đơn POS -> `healthRecords[]` của `POST /order/pos` (chỉ `forWhom`, `content`). Bỏ bản để trống hẳn;
 * thiếu một trong hai ô, quá số lượng hoặc quá độ dài thì ném câu tiếng Việt thay vì để BE trả 400 chung.
 */
export function toBeOrderHealthRecords(drafts: OrderHealthDraft[] | undefined): OrderHealthDraft[] {
  const list = (drafts ?? [])
    .map((d) => ({ forWhom: d.forWhom.trim(), content: d.content.trim() }))
    .filter((d) => d.forWhom || d.content)
  if (list.length > MAX_ORDER_HEALTH_RECORDS) throw new Error(`Chỉ khai tối đa ${MAX_ORDER_HEALTH_RECORDS} bản bệnh sử/đơn`)
  for (const d of list) {
    if (!d.forWhom || !d.content) throw new Error('Bệnh sử cần đủ "Mua cho" và nội dung')
    if (d.forWhom.length > HEALTH_FOR_WHOM_MAX) throw new Error(`"Mua cho" tối đa ${HEALTH_FOR_WHOM_MAX} ký tự`)
    if (d.content.length > HEALTH_CONTENT_MAX) throw new Error(`Nội dung bệnh sử tối đa ${HEALTH_CONTENT_MAX} ký tự`)
  }
  return list
}
