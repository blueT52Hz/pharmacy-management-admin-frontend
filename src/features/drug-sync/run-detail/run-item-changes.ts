import { CONFLICT_FIELDS } from '@/api/hooks/use-drug-conflicts'
import type { DrugSyncRunItem } from '@/api/hooks/use-drug-sync'

const FIELD_LABELS = new Map(CONFLICT_FIELDS.map((f) => [f.value, f.label]))

/** Cột ngày (`YYYY-MM-DD`) và cột boolean trong 13 cột đồng bộ (khớp BE `drug-sync-apply.service.ts`). */
const DATE_FIELDS = new Set(['registeredAt', 'registrationExpiresAt'])
const BOOLEAN_FIELDS = new Set(['isPrescription'])

/** Nhãn tiếng Việt của một cột; cột lạ hiện đúng tên cột. */
export const fieldLabel = (field: string) => FIELD_LABELS.get(field) ?? field

/** Danh sách cột đã đổi: ưu tiên khóa của `changes`, đợt cũ (`changes` null) dùng `changedFields`. */
export function changedFieldList(
  item: Pick<DrugSyncRunItem, 'changes' | 'changedFields'>
) {
  const keys = item.changes ? Object.keys(item.changes) : item.changedFields
  return keys.map((key) => ({ key, label: fieldLabel(key) }))
}

/** Hiển thị giá trị cột: rỗng → "(trống)"; chỉ cột boolean → Có/Không, chỉ cột ngày → dd/MM/yyyy. */
export function formatChangeValue(
  field: string,
  v: string | null | undefined
): string {
  if (v === null || v === undefined || v === '') return '(trống)'
  if (BOOLEAN_FIELDS.has(field)) {
    if (v === 'true') return 'Có'
    if (v === 'false') return 'Không'
  }
  if (DATE_FIELDS.has(field)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
    if (m) return `${m[3]}/${m[2]}/${m[1]}`
  }
  return v
}
