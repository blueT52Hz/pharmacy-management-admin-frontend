import { cn } from '@/lib/utils'
import { Separator } from '@/components/ui/separator'

type ContentSectionProps = {
  title: string
  desc: string
  children: React.JSX.Element
  /** Nội dung rộng (bảng nhiều cột). */
  wide?: boolean
}

export function ContentSection({ title, desc, children, wide }: ContentSectionProps) {
  return (
    <div className='flex flex-1 flex-col'>
      <div data-tour='settings-section-title' className='flex-none'>
        <h3 className='text-lg font-medium'>{title}</h3>
        <p className='text-sm text-muted-foreground'>{desc}</p>
      </div>
      <Separator className='my-4 flex-none' />
      <div className='faded-bottom h-full w-full overflow-y-auto scroll-smooth pe-4 pb-12'>
        <div className={cn('-mx-1 px-1.5', wide ? 'lg:max-w-4xl' : 'lg:max-w-xl')}>{children}</div>
      </div>
    </div>
  )
}
