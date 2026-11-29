import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useBranchesContext } from './branches-provider'

export function BranchesPrimaryButtons() {
  const { setOpen } = useBranchesContext()
  const canCreate = useCan('branch:create')

  if (!canCreate) return null

  return (
    <Button data-tour='branches-add' className='space-x-1' onClick={() => setOpen('create')}>
      <span>Thêm chi nhánh</span> <Plus size={18} />
    </Button>
  )
}
