import type { GuidanceItem } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import type { GuidanceDraftState, GuidanceSection } from '../lib/guidance-draft-state'
import {
  editEntryText,
  toggleEntryHidden,
  toggleItemHidden,
} from '../lib/guidance-draft-state'
import { GuidanceReviewEntry } from './guidance-review-entry'

type Props = {
  item: GuidanceItem
  state: GuidanceDraftState
  onChange: (next: GuidanceDraftState) => void
}

/** Danh sách phẳng các mục của một thuốc, giữ đúng thứ tự: liều, tương tác thuốc, bệnh lý, thức ăn. */
function listEntries(item: GuidanceItem) {
  const dosage = item.dosage
    ? [{ ...item.dosage, section: 'dosage' as GuidanceSection, index: 0, label: 'Liều dùng' }]
    : []
  return [
    ...dosage,
    ...item.pairInteractions.map((e, index) => ({
      ...e,
      section: 'pairInteractions' as GuidanceSection,
      index,
      label: `Tương tác với ${e.otherProductName}`,
    })),
    ...item.diseaseWarnings.map((e, index) => ({
      ...e,
      section: 'diseaseWarnings' as GuidanceSection,
      index,
      label: `Bệnh lý: ${e.diseaseName}`,
    })),
    ...item.foodWarnings.map((e, index) => ({
      ...e,
      section: 'foodWarnings' as GuidanceSection,
      index,
      label: `Thức ăn: ${e.foodName}`,
    })),
  ]
}

/** Một thuốc: ẩn cả thuốc, hoặc ẩn / sửa từng mục. */
export function GuidanceReviewItem({ item, state, onChange }: Props) {
  const id = item.orderItemId
  const entries = listEntries(item)
  const shown = item.hidden ? 0 : entries.filter((e) => !e.hidden).length

  return (
    <div className='rounded-xl border bg-card'>
      <label className='flex cursor-pointer items-center gap-3 px-4 py-3'>
        <Checkbox checked={!item.hidden} onCheckedChange={() => onChange(toggleItemHidden(state, id))} />
        <span
          className={cn(
            'min-w-0 flex-1 font-semibold tracking-tight',
            item.hidden && 'text-muted-foreground line-through'
          )}
        >
          {item.productName}
        </span>
        {entries.length > 0 && (
          <span className='shrink-0 text-xs tabular-nums text-muted-foreground'>
            {shown}/{entries.length} mục hiện
          </span>
        )}
      </label>

      {!item.hidden && (
        <div className='divide-y border-t px-4'>
          {entries.map((e) => (
            <GuidanceReviewEntry
              key={`${e.section}-${e.index}`}
              label={e.label}
              text={e.text}
              hidden={e.hidden}
              edited={e.edited}
              onToggle={() => onChange(toggleEntryHidden(state, id, e.section, e.index))}
              onText={(text) => onChange(editEntryText(state, id, e.section, e.index, text))}
            />
          ))}
          {!entries.length && (
            <p className='py-3 text-xs text-muted-foreground'>Chưa có dữ liệu hướng dẫn cho sản phẩm này.</p>
          )}
        </div>
      )}
    </div>
  )
}
