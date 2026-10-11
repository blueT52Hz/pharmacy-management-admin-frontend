import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useCustomersContext } from './customers-provider'

export function CustomersPrimaryButtons() {
  const { setOpen } = useCustomersContext()
  const canEdit = useCan('customer:create')

  // Không có quyền thêm thì chỉ xem danh mục.
  if (!canEdit) return null

  return (
    <div className='flex gap-2'>
      <Button className='space-x-1' onClick={() => setOpen('create')}>
        <span>Thêm khách hàng</span> <Plus size={18} />
      </Button>
    </div>
  )
}
