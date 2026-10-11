import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useSuppliersContext } from './suppliers-provider'

export function SuppliersPrimaryButtons() {
  const { setOpen } = useSuppliersContext()
  const canEdit = useCan('supplier:create')

  // Không có quyền thêm thì chỉ xem danh mục.
  if (!canEdit) return null

  return (
    <div className='flex gap-2'>
      <Button className='space-x-1' onClick={() => setOpen('create')}>
        <span>Thêm nhà cung cấp</span> <Plus size={18} />
      </Button>
    </div>
  )
}
