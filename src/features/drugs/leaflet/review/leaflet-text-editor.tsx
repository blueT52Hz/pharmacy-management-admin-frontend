import { useId } from 'react'
import { LEAFLET_TEXT_MAX_LENGTH } from '@/api/contract'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type Props = { value: string; onChange: (value: string) => void; readOnly: boolean }

/** Ô sửa text tờ HDSD, bắt đầu từ bản máy đọc đã làm sạch. */
export function LeafletTextEditor({ value, onChange, readOnly }: Props) {
  const id = useId()
  return (
    <div className='space-y-1.5'>
      <Label htmlFor={id}>Nội dung tờ hướng dẫn sử dụng</Label>
      <Textarea
        id={id}
        value={value}
        readOnly={readOnly}
        maxLength={LEAFLET_TEXT_MAX_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        className='field-sizing-fixed h-[55svh] resize-y font-mono text-sm'
        spellCheck={false}
      />
    </div>
  )
}
