import { toast } from 'sonner'
import type { BePosProduct } from '@/api/adapters/be-pos-product-adapter'
import type { DrugWithUnits } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import type { PriceBookRef } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

type Props = {
  product: BePosProduct
  /** Thuốc mock cùng id — chỉ để đổi id quy đổi BE → unitId của giỏ. */
  drug: DrugWithUnits
  canSell: boolean
  /** Bảng giá đang chọn (undefined = Bảng giá chung). */
  book?: PriceBookRef & { name: string }
  onAdd: (line: { drugId: string; unitId: string; qty: number }) => void
  onAdded: () => void
}

/**
 * Kết quả tra hàng chế độ BE: giá + tồn bán được từng đơn vị lấy từ `/order/pos-products`.
 * Đơn vị hết hàng → "Hết hàng", nút khoá. Bấm "Thêm" = thêm 1 đơn vị (sửa số lượng ở giỏ).
 */
export function PosProductResult({ product, drug, canSell, book, onAdd, onAdded }: Props) {
  const allSoldOut = product.units.every((u) => u.sellableQuantity < 1)

  return (
    <div className={cn('rounded-md border p-3', allSoldOut && 'opacity-60')}>
      <div className='flex items-start justify-between gap-2'>
        <span className='font-medium'>{product.name}</span>
        {product.requiresPrescription && <Badge variant='secondary'>Kê đơn</Badge>}
      </div>
      <div className='text-muted-foreground text-xs'>{product.code}</div>
      <div className='mt-2 space-y-1'>
        {product.units.map((u) => {
          const soldOut = u.sellableQuantity < 1
          // Giá hiển thị = giá trong bảng, không có thì giá chung; BLOCK + ngoài bảng → không bán.
          const notInBook = !!book && u.outOfBook && book.outOfBookPolicy === 'block'
          const price = u.bookPrice ?? u.salePrice
          const unitId = drug.conversions.find((c) => c.id === u.id)?.unitId
          return (
            <div key={u.id} className='flex items-center gap-2 text-sm'>
              <span className='w-14 shrink-0'>{u.unitName}</span>
              <span className='text-muted-foreground flex-1 text-xs'>
                {formatMoney(price)} ·{' '}
                {notInBook ? (
                  <span className='text-destructive font-medium'>Không có trong bảng giá "{book?.name}"</span>
                ) : soldOut ? (
                  <span className='text-destructive font-medium'>Hết hàng</span>
                ) : (
                  <>còn {u.sellableQuantity}</>
                )}
              </span>
              <Button
                type='button'
                size='sm'
                variant='outline'
                disabled={soldOut || notInBook || !canSell || !unitId}
                onClick={() => {
                  if (!unitId) return
                  if (book && u.outOfBook && book.outOfBookPolicy === 'warn') {
                    toast.warning(`${product.name} không có trong bảng giá "${book.name}", bán theo giá chung`)
                  }
                  onAdd({ drugId: product.id, unitId, qty: 1 })
                  toast.success(`Đã thêm 1 ${u.unitName.toLowerCase()} ${product.name}`)
                  onAdded()
                }}
              >
                {soldOut ? 'Hết hàng' : notInBook ? 'Ngoài bảng giá' : 'Thêm'}
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
