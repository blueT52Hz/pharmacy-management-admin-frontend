import type { PurchaseReturnDetail } from '@/api/contract'
import { useCanSeeCost } from '@/hooks/use-can'
import { formatIsoDate } from '@/lib/format-display'
import { money } from './purchase-returns-columns'

/** Bảng hàng của panel chi tiết: Mã | Tên (+ghi chú) | Lô/HSD | SL | Giá nhập | Giá trả lại | Thành tiền. */
export function PurchaseReturnDetailLines({ doc }: { doc: PurchaseReturnDetail }) {
  // Không có quyền xem giá nhập: BE trả unitCost/returnPrice = null (K8) → bỏ 3 cột tiền.
  const seeCost = useCanSeeCost()
  return (
    <div className='bg-background max-h-72 overflow-auto rounded-md border'>
      <table className='w-full text-sm'>
        <thead className='bg-muted/50 text-muted-foreground sticky top-0 text-xs'>
          <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold'>
            <th className='text-start'>Mã hàng</th><th className='text-start'>Tên hàng</th><th className='text-start'>Lô / HSD</th>
            <th className='text-end'>Số lượng</th>
            {seeCost && (
              <>
                <th className='text-end'>Giá nhập</th><th className='text-end'>Giá trả lại</th>
                <th className='text-end'>Thành tiền</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l) => (
            <tr key={l.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
              <td className='text-primary'>{l.drugCode}</td>
              <td>
                {l.drugName} <span className='text-muted-foreground text-xs'>({l.unitName})</span>
                {doc.itemNotes?.[l.drugId] && <p className='text-muted-foreground text-xs'>{doc.itemNotes[l.drugId]}</p>}
              </td>
              <td className='text-muted-foreground text-xs'>{l.lotNumber}{l.expDate && ` · ${formatIsoDate(l.expDate)}`}</td>
              <td className='text-end tabular-nums'>{money(l.qty)}</td>
              {seeCost && (
                <>
                  <td className='text-end tabular-nums'>{money(l.unitCost)}</td>
                  <td className='text-end tabular-nums'>{money(l.returnPrice)}</td>
                  <td className='text-end font-medium tabular-nums'>{money(l.lineAmount)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
