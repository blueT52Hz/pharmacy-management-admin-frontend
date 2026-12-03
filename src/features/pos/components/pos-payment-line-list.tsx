import { linePrice } from '../lib/cart-subtotal'
import { posMoney } from '../lib/pos-format'
import type { PosSale } from '../lib/use-pos-sale'

/** Danh sách hàng chỉ đọc trong hộp thanh toán: soát lại trước khi thu tiền. Sửa số lượng làm ở giỏ. */
export function PosPaymentLineList({ sale }: { sale: PosSale }) {
  if (sale.lines.length === 0) {
    return <p className='text-muted-foreground rounded-md border border-dashed py-6 text-center'>Chưa có hàng trong hoá đơn</p>
  }
  return (
    <ul className='divide-y'>
      {sale.lines.map((line, i) => {
        const drug = sale.drugById.get(line.drugId)
        const unit = sale.units.find((u) => u.id === line.unitId)?.name
        const { price } = linePrice(drug, line, sale.book)
        return (
          <li key={`${i}-${line.unitId}`} className='flex items-baseline gap-3 py-2'>
            <div className='min-w-0 flex-1'>
              <p className='truncate font-medium'>{drug?.name ?? '(thuốc đã xoá)'}</p>
              <p className='text-muted-foreground text-xs tabular-nums'>
                {line.qty} {unit} × {posMoney(price)}
              </p>
            </div>
            <span className='tabular-nums'>{posMoney(line.qty * price)}</span>
          </li>
        )
      })}
    </ul>
  )
}
