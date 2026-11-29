import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useUsersContext } from './users-provider'

export function UsersPrimaryButtons() {
  const { setOpen } = useUsersContext()
  const canCreate = useCan('user:create')

  if (!canCreate) return null

  return (
    <Button data-tour='users-add' className='space-x-1' onClick={() => setOpen('create')}>
      <span>Thêm người dùng</span> <Plus size={18} />
    </Button>
  )
}
