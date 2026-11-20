import { docDateIssue } from '@/lib/doc-date-window'

/** Dòng báo lỗi dưới ô ngày chứng từ (lùi quá 7 ngày / ở tương lai — BE L9). Hợp lệ thì không hiện gì. */
export function DocDateIssue({ value }: { value: string }) {
  const issue = docDateIssue(value)
  return issue ? <p className='mt-1 text-xs text-destructive'>{issue}</p> : null
}
