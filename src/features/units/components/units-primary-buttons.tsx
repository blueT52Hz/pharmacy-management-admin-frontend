import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useUnitsContext } from './units-provider'

export function UnitsPrimaryButtons() {
  const { setOpen } = useUnitsContext()
  const canCreate = useCan('unit:create')

  if (!canCreate) return null

  return (
    <Button className='space-x-1' onClick={() => setOpen('create')}>
      <span>Thêm đơn vị</span> <Plus size={18} />
    </Button>
  )
}
