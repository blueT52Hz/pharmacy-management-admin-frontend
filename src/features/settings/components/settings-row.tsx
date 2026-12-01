import { cn } from '@/lib/utils'

/** Khung viền chứa các hàng thiết lập. */
export function SettingsRows({ children }: { children: React.ReactNode }) {
  return <div className='divide-y rounded-lg border'>{children}</div>
}

type SettingsRowProps = Omit<React.ComponentProps<'section'>, 'title'> & {
  title: string
  desc?: string
}

/**
 * Một nhóm thiết lập: tên và mô tả bên trái, các ô bên phải tự chia cột theo chỗ trống.
 * Con cần chiếm cả hàng thì thêm `col-span-full`.
 */
export function SettingsRow({ title, desc, children, className, ...props }: SettingsRowProps) {
  return (
    <section
      className={cn(
        'grid gap-4 p-4 @3xl/content:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] @3xl/content:gap-8 @3xl/content:p-5',
        className
      )}
      {...props}
    >
      <div className='space-y-1'>
        <h4 className='text-sm font-semibold'>{title}</h4>
        {desc && <p className='text-xs text-muted-foreground'>{desc}</p>}
      </div>
      <div className='grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))] content-start items-start gap-x-8 gap-y-4'>
        {children}
      </div>
    </section>
  )
}
