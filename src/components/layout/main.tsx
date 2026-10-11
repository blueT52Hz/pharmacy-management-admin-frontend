import { cn } from '@/lib/utils'

type MainProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  fluid?: boolean
  ref?: React.Ref<HTMLElement>
}

export function Main({ fixed, className, fluid, ...props }: MainProps) {
  return (
    <main
      data-layout={fixed ? 'fixed' : 'auto'}
      className={cn(
        // Horizontal padding scales with the content area instead of staying
        // at a fixed 16px, so wide screens get breathing room without gutters
        'px-4 py-6 @3xl/content:px-6 @5xl/content:px-8',

        // If layout is fixed, make the main container flex and grow
        fixed && 'flex grow flex-col overflow-hidden',

        // If layout is not fluid, cap the width only on ultra-wide screens.
        // Below that the content fills the available space - admin tables and
        // dashboards need the width more than they need a short line length.
        !fluid &&
          '@[120rem]/content:mx-auto @[120rem]/content:w-full @[120rem]/content:max-w-[120rem]',
        className
      )}
      {...props}
    />
  )
}
