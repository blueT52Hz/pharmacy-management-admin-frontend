import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useManufacturersContext } from './manufacturers-provider'

export function ManufacturersPrimaryButtons() {
  const { setOpen } = useManufacturersContext()
  const canCreate = useCan('manufacturer:create')

  if (!canCreate) return null

  return (
    <Button data-tour='manufacturers-add' className='space-x-1' onClick={() => setOpen('create')}>
      <span>Thêm nhà sản xuất</span> <Plus size={18} />
    </Button>
  )
}
