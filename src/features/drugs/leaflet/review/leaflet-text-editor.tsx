import { useId } from 'react'
import { LEAFLET_TEXT_MAX_LENGTH } from '@/api/contract'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type Props = { value: string; onChange: (value: string) => void; readOnly: boolean }

/** Ô sửa text tờ HDSD, bắt đầu từ bản máy đọc đã làm sạch; lấp đầy khung chứa. */
export function LeafletTextEditor({ value, onChange, readOnly }: Props) {
  const id = useId()
  return (
    <div className='h-full'>
      <Label htmlFor={id} className='sr-only'>Nội dung tờ hướng dẫn sử dụng</Label>
      <Textarea
        id={id}
        value={value}
        readOnly={readOnly}
        maxLength={LEAFLET_TEXT_MAX_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        className='field-sizing-fixed focus-visible:ring-ring/50 h-full min-h-0 resize-none rounded-none border-0 p-4 font-mono text-sm leading-relaxed shadow-none focus-visible:ring-2 focus-visible:ring-inset'
        spellCheck={false}
      />
    </div>
  )
}
