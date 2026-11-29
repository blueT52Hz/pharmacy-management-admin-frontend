import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useDrugCategoriesContext } from './drug-categories-provider'

export function DrugCategoriesPrimaryButtons() {
  const { setOpen } = useDrugCategoriesContext()
  const canEdit = useCan('category:create')

  // Không có quyền thêm thì chỉ xem danh mục.
  if (!canEdit) return null

  return (
    <div className='flex gap-2'>
      <Button data-tour='drug-categories-add' className='space-x-1' onClick={() => setOpen('create')}>
        <span>Thêm nhóm hàng</span> <Plus size={18} />
      </Button>
    </div>
  )
}
