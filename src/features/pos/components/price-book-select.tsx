import { Tags } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { useApplicablePriceBooks } from '@/api/hooks/use-price-books'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { BeMissing } from '@/components/be-missing'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const GENERAL = '__general__'

/** Ô chọn bảng giá đầu giỏ. Chỉ liệt kê bảng dùng được ở chi nhánh này cho người đang đăng nhập. */
export function PriceBookSelect({ disabled }: { disabled?: boolean }) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const beMode = isRealDomain('sales-order') && !isRealDomain('price-book')
  const { data: books = [] } = useApplicablePriceBooks(beMode ? null : branchId)
  const priceBookId = useCartStore((s) => s.priceBookId)
  const setPriceBookId = useCartStore((s) => s.setPriceBookId)
  // BE nhưng bảng giá còn mock: ô khoá, chỉ hiện Bảng giá chung (đỏ gạch ngang).
  if (beMode) {
    return (
      <div className='border-input flex h-8 w-48 items-center gap-2 rounded-md border px-3 text-sm' aria-label='Bảng giá'>
        <Tags className='size-4' />
        <BeMissing>Bảng giá chung</BeMissing>
      </div>
    )
  }
  return (
    <Select
      value={priceBookId ?? GENERAL}
      onValueChange={(v) => setPriceBookId(v === GENERAL ? undefined : v)}
      disabled={disabled}
    >
      <SelectTrigger size='sm' className='w-48' aria-label='Bảng giá'>
        <Tags className='size-4' />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={GENERAL}>Bảng giá chung</SelectItem>
        {books.map((b) => (
          <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
