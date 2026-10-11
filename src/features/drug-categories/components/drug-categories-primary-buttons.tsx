import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useDrugCategoriesContext } from './drug-categories-provider'

export function DrugCategoriesPrimaryButtons() {
  const { setOpen } = useDrugCategoriesContext()
  const canEdit = useCan('drug_category:create')

  // Không có quyền thêm thì chỉ xem danh mục.
  if (!canEdit) return null

  return (
    <div className='flex gap-2'>
      <Button className='space-x-1' onClick={() => setOpen('create')}>
        <span>Thêm nhóm thuốc</span> <Plus size={18} />
      </Button>
    </div>
  )
}
