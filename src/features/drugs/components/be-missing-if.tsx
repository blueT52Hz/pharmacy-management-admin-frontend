import type { ReactNode } from 'react'
import { BeMissing } from '@/components/be-missing'
import { isBeMissingName } from './be-missing-field'

/** Bọc `<BeMissing>` khi trường `field` là giá trị minh hoạ (BE chưa có); ngược lại hiện nguyên. */
export function BeMissingIf({ field, children }: { field: string; children: ReactNode }) {
  return isBeMissingName(field) ? <BeMissing>{children}</BeMissing> : <>{children}</>
}
