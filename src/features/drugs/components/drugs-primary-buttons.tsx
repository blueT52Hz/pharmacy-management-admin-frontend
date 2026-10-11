import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCan } from '@/hooks/use-can'
import { useDrugsContext } from './drugs-provider'

export function DrugsPrimaryButtons() {
  const { setOpen } = useDrugsContext()
  const canEdit = useCan('drug:create')

  // Không có quyền thêm thì chỉ xem danh mục.
  if (!canEdit) return null

  return (
    <div className='flex gap-2'>
      <Button className='space-x-1' onClick={() => setOpen('create')}>
        <span>Thêm thuốc</span> <Plus size={18} />
      </Button>
    </div>
  )
}
