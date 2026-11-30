import { Link } from '@tanstack/react-router'
import { Plus, PlugZap } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useBranchesContext } from './branches-provider'

export function BranchesPrimaryButtons() {
  const { setOpen } = useBranchesContext()
  const canCreate = useCan('branch:create')
  const canOpenDqg = useCan('dqg:read')

  if (!canCreate && !canOpenDqg) return null

  return (
    <div className='flex flex-wrap gap-2'>
      {canOpenDqg && (
        <Button
          asChild
          variant='outline'
          className='space-x-1'
          data-tour='branches-dqg-link'
        >
          <Link to='/dqg-connections'>
            <span>Kết nối CSDL Dược</span> <PlugZap size={18} />
          </Link>
        </Button>
      )}
      {canCreate && (
        <Button
          data-tour='branches-add'
          className='space-x-1'
          onClick={() => setOpen('create')}
        >
          <span>Thêm chi nhánh</span> <Plus size={18} />
        </Button>
      )}
    </div>
  )
}
