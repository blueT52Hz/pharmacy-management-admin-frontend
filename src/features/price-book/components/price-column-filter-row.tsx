import { useEffect, useRef, useState } from 'react'
import type { Column } from '@tanstack/react-table'
import type { PriceTableRow } from '../group-price-rows'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { TableHead, TableRow } from '@/components/ui/table'
import { usePriceBookSearch } from './use-price-book-search'

/** Ô lọc theo chữ dưới tiêu đề cột; ghi URL sau 300ms ngừng gõ. */
function ColumnSearchInput({ field, placeholder, className }: {
  field: 'code' | 'name'
  placeholder: string
  className?: string
}) {
  const { search, patch } = usePriceBookSearch()
  const urlValue = search[field] ?? ''
  const [text, setText] = useState(urlValue)
  const debounced = useDebouncedValue(text, 300)
  useEffect(() => {
    // Chỉ ghi khi khác URL — tránh lần mount đầu đưa về trang 1.
    if (debounced.trim() !== urlValue) patch({ [field]: debounced.trim() || undefined })
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps
  // "Bỏ lọc" xoá URL → xoá luôn chữ trong ô (chỉ khi ô không đang chờ debounce).
  const live = useRef({ text, debounced })
  live.current = { text, debounced }
  useEffect(() => {
    const { text: t, debounced: d } = live.current
    if (urlValue === '' && t !== '' && t === d) setText('')
  }, [urlValue])
  return (
    <Input
      value={text}
      onChange={(e) => setText(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={cn('bg-background h-8 font-normal', className)}
    />
  )
}

// Độ rộng cố định để ô tìm không kéo giãn cột (KiotViet: mã hẹp, tên rộng).
const FILTERS: Partial<Record<string, { field: 'code' | 'name'; placeholder: string; className: string }>> = {
  code: { field: 'code', placeholder: 'Tìm mã hàng', className: 'w-36' },
  name: { field: 'name', placeholder: 'Tìm tên hàng', className: 'w-full max-w-80' },
}

/** Hàng tìm dưới tiêu đề bảng (như KiotViet): "Tìm mã hàng" / "Tìm tên hàng", cột khác để trống. */
export function PriceColumnFilterRow({ columns }: { columns: Column<PriceTableRow>[] }) {
  return (
    <TableRow className='hover:bg-transparent'>
      {columns.map((col) => {
        const f = FILTERS[col.id]
        return (
          <TableHead key={col.id} className={cn('h-auto py-1.5', col.columnDef.meta?.className)}>
            {f && <ColumnSearchInput field={f.field} placeholder={f.placeholder} className={f.className} />}
          </TableHead>
        )
      })}
    </TableRow>
  )
}
