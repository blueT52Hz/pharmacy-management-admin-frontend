import type { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useStockFilters, type StockView } from './stock-filters-context'

const VIEWS: { value: StockView; label: string }[] = [
  { value: 'batches', label: 'Theo lô' },
  { value: 'products', label: 'Theo hàng' },
  { value: 'ledger', label: 'Sổ kho' },
]

type Props = {
  /** Có thì hiện ô tìm (ghi vào `filters.q`); Sổ kho không có ô tìm. */
  placeholder?: string
  /** Nút bên phải (Ẩn hiện cột…). */
  right?: ReactNode
}

/** [Theo lô | Theo hàng | Sổ kho] · ô tìm · nút phải — khuôn thanh công cụ các trang phiếu. */
export function StockToolbar({ placeholder, right }: Props) {
  const { filters, beMode, patch } = useStockFilters()
  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      {/* Mock toàn phần chỉ có Theo lô → không hiện bộ chuyển. */}
      {beMode && (
        <Tabs value={filters.view} onValueChange={(v) => patch({ view: v as StockView })}>
          <TabsList className='h-8'>
            {VIEWS.map((v) => (
              <TabsTrigger key={v.value} value={v.value} className='px-3 text-sm'>
                {v.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      {placeholder && (
        <div className='relative w-full max-w-md'>
          <Search className='text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
          <Input
            className='h-8 ps-8'
            placeholder={placeholder}
            aria-label={placeholder}
            value={filters.q}
            onChange={(e) => patch({ q: e.target.value })}
          />
        </div>
      )}
      {right && <div className='ms-auto flex flex-wrap items-center gap-2'>{right}</div>}
    </div>
  )
}
