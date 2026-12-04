import { AlertTriangle, Paperclip } from 'lucide-react'
import type { DrugBrief } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { DrugBriefText } from '@/features/drugs/leaflet/registration-duplicate-dialog'

type Props = {
  drugs: DrugBrief[]
  isEdit: boolean
  /** Đang điền từ tờ HDSD: cho gắn tờ vào thuốc CSDL Dược đã có. */
  onAttach?: (drugId: string) => void
  pending: boolean
}

/** Khung báo trùng số đăng ký với thuốc CSDL Dược (1616): không tạo thuốc mới. */
export function LeafletAttachDqgPanel({ drugs, isEdit, onAttach, pending }: Props) {
  return (
    <div role='alert' className='space-y-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3'>
      <p className='flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-400'>
        <AlertTriangle className='size-4' />
        {isEdit
          ? 'Số đăng ký đã có trong danh mục CSDL Dược quốc gia - không đổi sang số này được:'
          : 'Số đăng ký đã có trong danh mục CSDL Dược quốc gia - không cần thêm, dùng thuốc này để tạo hàng hóa:'}
      </p>
      {drugs.map((drug) => (
        <div key={drug.id} className='flex flex-wrap items-center justify-between gap-2'>
          <DrugBriefText drug={drug} />
          {onAttach && (
            <Button type='button' size='sm' variant='outline' disabled={pending} onClick={() => onAttach(drug.id)}>
              <Paperclip className='size-4' /> Gắn tờ HDSD vào thuốc này
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}
