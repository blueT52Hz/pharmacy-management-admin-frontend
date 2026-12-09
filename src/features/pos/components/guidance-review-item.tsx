import type { GuidanceItem } from '@/api/contract'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import type { GuidanceDraftState, GuidanceSection } from '../lib/guidance-draft-state'
import {
  editEntryText,
  toggleEntryHidden,
  toggleItemHidden,
} from '../lib/guidance-draft-state'

type Props = {
  item: GuidanceItem
  state: GuidanceDraftState
  onChange: (next: GuidanceDraftState) => void
}

/** Một dòng chỉnh được: hộp "hiện trên trang khách" + ô sửa chữ. */
function EntryRow(props: {
  label: string
  text: string
  hidden: boolean
  edited: boolean
  onToggle: () => void
  onText: (text: string) => void
}) {
  return (
    <div className='space-y-2 rounded-lg bg-muted/40 p-3 transition-colors focus-within:bg-muted/60'>
      <label className='flex cursor-pointer items-center gap-2 text-sm font-medium'>
        <Checkbox checked={!props.hidden} onCheckedChange={props.onToggle} />
        <span className={props.hidden ? 'text-muted-foreground line-through' : ''}>{props.label}</span>
        {props.edited && <span className='text-xs font-normal text-amber-600'>(đã sửa)</span>}
      </label>
      <Textarea
        value={props.text}
        disabled={props.hidden}
        rows={2}
        maxLength={2000}
        onChange={(e) => props.onText(e.target.value)}
      />
    </div>
  )
}

/** Panel chỉnh một thuốc: ẩn cả thuốc, hoặc ẩn / sửa từng mục (liều, tương tác thuốc, bệnh, thức ăn). */
export function GuidanceReviewItem({ item, state, onChange }: Props) {
  const id = item.orderItemId
  const toggle = (section: GuidanceSection, index = 0) => onChange(toggleEntryHidden(state, id, section, index))
  const edit = (section: GuidanceSection, index: number, text: string) =>
    onChange(editEntryText(state, id, section, index, text))

  return (
    <div className='space-y-3 rounded-xl border bg-card p-4 shadow-sm'>
      <label className='flex cursor-pointer items-center gap-2 text-base font-semibold tracking-tight'>
        <Checkbox checked={!item.hidden} onCheckedChange={() => onChange(toggleItemHidden(state, id))} />
        <span className={item.hidden ? 'text-muted-foreground line-through' : ''}>{item.productName}</span>
      </label>

      {!item.hidden && (
        <div className='space-y-2 ps-6'>
          {item.dosage && (
            <EntryRow
              label='Liều dùng'
              text={item.dosage.text}
              hidden={item.dosage.hidden}
              edited={item.dosage.edited}
              onToggle={() => toggle('dosage')}
              onText={(text) => edit('dosage', 0, text)}
            />
          )}
          {item.pairInteractions.map((e, i) => (
            <EntryRow
              key={`pair-${i}`}
              label={`Tương tác với ${e.otherProductName}`}
              text={e.text}
              hidden={e.hidden}
              edited={e.edited}
              onToggle={() => toggle('pairInteractions', i)}
              onText={(text) => edit('pairInteractions', i, text)}
            />
          ))}
          {item.diseaseWarnings.map((e, i) => (
            <EntryRow
              key={`disease-${i}`}
              label={`Bệnh lý: ${e.diseaseName}`}
              text={e.text}
              hidden={e.hidden}
              edited={e.edited}
              onToggle={() => toggle('diseaseWarnings', i)}
              onText={(text) => edit('diseaseWarnings', i, text)}
            />
          ))}
          {item.foodWarnings.map((e, i) => (
            <EntryRow
              key={`food-${i}`}
              label={`Thức ăn: ${e.foodName}`}
              text={e.text}
              hidden={e.hidden}
              edited={e.edited}
              onToggle={() => toggle('foodWarnings', i)}
              onText={(text) => edit('foodWarnings', i, text)}
            />
          ))}
          {!item.dosage &&
            !item.pairInteractions.length &&
            !item.diseaseWarnings.length &&
            !item.foodWarnings.length && (
              <p className='text-xs text-muted-foreground'>Chưa có dữ liệu hướng dẫn cho sản phẩm này.</p>
            )}
        </div>
      )}
    </div>
  )
}
