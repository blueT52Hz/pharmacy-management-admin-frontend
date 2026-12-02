import { Bot, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PosProductSearchBox } from './pos-product-search-box'

type Props = {
  /** `bar`: trên thanh xanh (Bán nhanh). `panel`: đầu cột phải, trên lưới hàng (Bán thường). */
  variant: 'bar' | 'panel'
  disabled?: boolean
  onOpenNlu: () => void
  onOpenAssistant: () => void
}

/** Ô "Tìm hàng hóa (F3)" + 2 nút AI (tìm bằng câu hỏi, trợ lý hỏi đáp thuốc). */
export function PosSearchWithAi({ variant, disabled, onOpenNlu, onOpenAssistant }: Props) {
  const bar = variant === 'bar'
  const btn = bar ? 'hover:bg-primary-foreground/15 hover:text-primary-foreground shrink-0' : 'text-foreground shrink-0'
  return (
    <div
      data-tour='pos-search'
      className={cn(
        'flex min-w-0 items-center gap-2',
        bar
          ? 'shrink self-center md:w-[clamp(17.5rem,36vw,30rem)] md:shrink-0 max-md:order-first max-md:w-full'
          : 'w-full'
      )}
    >
      <PosProductSearchBox disabled={disabled} variant={variant} />
      <div className='flex shrink-0 items-center'>
        <Button variant='ghost' size='icon' className={btn} title='Tìm thuốc bằng câu hỏi'
          aria-label='Tìm thuốc bằng câu hỏi' onClick={onOpenNlu}>
          <Sparkles className='size-5' />
        </Button>
        <Button variant='ghost' size='icon' className={btn} title='Trợ lý hỏi đáp thuốc'
          aria-label='Trợ lý hỏi đáp thuốc' onClick={onOpenAssistant}>
          <Bot className='size-5' />
        </Button>
      </div>
    </div>
  )
}
