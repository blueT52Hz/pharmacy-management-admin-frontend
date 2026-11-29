import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useRolesContext } from './roles-provider'

export function RolesPrimaryButtons() {
  const { setOpen } = useRolesContext()
  const canCreate = useCan('permission:update')

  if (!canCreate) return null

  return (
    <Button data-tour='roles-add' className='space-x-1' onClick={() => setOpen('create')}>
      <span>Thêm vai trò</span> <Plus size={18} />
    </Button>
  )
}
