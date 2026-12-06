import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DrugFormSectionCard } from '@/features/drugs/components/drug-form-section-card'
import { LEAFLET_INFO_FIELD_LABELS, LEAFLET_INFO_KEYS } from './catalog-drug-field-groups'

type Props = {
  /** Giá trị đang hiện ở từng ô (đã gồm chỗ người dùng sửa). */
  values: Record<string, string>
  onChange: (key: string, value: string) => void
  disabled?: boolean
}

/**
 * Khối "Thông tin đọc từ tờ HDSD" (chế độ gắn vào thuốc đã có): các ô sửa được, không ghi vào thuốc. Giá trị chỉ gửi
 * kèm để BE đánh giá độ chính xác của máy đọc.
 */
export function LeafletExtractedInfo({ values, onChange, disabled }: Props) {
  return (
    <DrugFormSectionCard title='Thông tin đọc từ tờ HDSD'>
      <p className='text-muted-foreground -mt-2 mb-3 text-xs'>
        Sửa nếu máy đọc sai so với tờ. Chỉ dùng để đánh giá kết quả đọc, không thay đổi thông tin thuốc.
      </p>
      <div className='grid items-start gap-x-6 gap-y-3 @md:grid-cols-2 @3xl:grid-cols-4'>
        {LEAFLET_INFO_KEYS.map((key) => (
          <div key={key} className='space-y-2'>
            <Label htmlFor={`leaflet-info-${key}`}>{LEAFLET_INFO_FIELD_LABELS[key]}</Label>
            <Input
              id={`leaflet-info-${key}`}
              value={values[key] ?? ''}
              onChange={(e) => onChange(key, e.target.value)}
              disabled={disabled}
            />
          </div>
        ))}
      </div>
    </DrugFormSectionCard>
  )
}
