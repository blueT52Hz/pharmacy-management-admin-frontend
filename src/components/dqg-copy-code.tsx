import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

/**
 * Mã giao dịch DQG kèm nút sao chép. Mã này dùng để đối chiếu với cổng DQG khi
 * có tranh chấp nên phải copy được, không chỉ hiển thị.
 */
export function DqgCopyCode({ value }: { value?: string | null }) {
  if (!value) return <span className='text-muted-foreground'>—</span>

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success('Đã sao chép mã giao dịch')
    } catch {
      toast.error('Không sao chép được, hãy chọn và copy thủ công')
    }
  }

  return (
    <span className='inline-flex items-center gap-1'>
      <code className='bg-muted rounded px-1.5 py-0.5 text-xs'>{value}</code>
      <Button
        type='button'
        variant='ghost'
        size='icon'
        className='size-6'
        onClick={copy}
        aria-label='Sao chép mã giao dịch'
      >
        <Copy className='size-3.5' />
      </Button>
    </span>
  )
}
