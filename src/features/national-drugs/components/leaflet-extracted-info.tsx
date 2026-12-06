import type { DrugLeafletDraftDetail } from '@/api/contract'
import { DrugFormSectionCard } from '@/features/drugs/components/drug-form-section-card'
import { LEAFLET_FIELD_LABELS } from './catalog-drug-form-fields'

/** Khối "Thông tin đọc từ tờ HDSD" (chế độ gắn vào thuốc đã có): liệt kê giá trị máy trích được để đối chiếu. */
export function LeafletExtractedInfo({ draft }: { draft: DrugLeafletDraftDetail }) {
  if (!draft.form) return null
  const drug = draft.form.drug as Record<string, string | null | undefined>
  const rows = Object.entries(LEAFLET_FIELD_LABELS)
    .map(([key, label]) => [label, drug[key]?.trim()] as const)
    .filter(([, value]) => !!value)
  return (
    <DrugFormSectionCard title='Thông tin đọc từ tờ HDSD' description='Chỉ để đối chiếu, không thay đổi thông tin thuốc.'>
      {rows.length === 0 ? (
        <p className='text-muted-foreground text-sm'>Chưa đọc được thông tin nào từ tờ HDSD.</p>
      ) : (
        <dl className='grid gap-x-6 gap-y-3 text-sm @2xl:grid-cols-2'>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className='text-muted-foreground text-xs'>{label}</dt>
              <dd className='whitespace-pre-wrap'>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </DrugFormSectionCard>
  )
}
