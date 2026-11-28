import type { ReactNode } from 'react'
import { BeMissing } from '@/components/be-missing'
import { isBeMissingName } from './be-missing-field'

/**
 * Bọc `<BeMissing>` khi trường `field` là giá trị minh hoạ (BE chưa có); ngược lại hiện nguyên.
 * `real`: giá trị chắc chắn từ BE (vd dòng `GET /stock/branch-products`) → không bao giờ đánh dấu minh hoạ.
 */
export function BeMissingIf({ field, real, children }: { field: string; real?: boolean; children: ReactNode }) {
  return !real && isBeMissingName(field) ? <BeMissing>{children}</BeMissing> : <>{children}</>
}
