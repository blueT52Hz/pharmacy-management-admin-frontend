import { Fragment, useState } from 'react'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { useCanSeeCost } from '@/hooks/use-can'
import { containsVi } from '@/lib/text'
import { formatIsoDate } from '@/lib/format-display'
import { Input } from '@/components/ui/input'
import { itemQty, itemsFromDoc } from '../editor/goods-receipt-draft'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

/** Bảng hàng của panel chi tiết (KiotViet): Mã | Tên | SL | Đơn giá | Giảm giá | Giá nhập | Thành tiền + dòng phụ lô. */
export function GoodsReceiptDetailLines({ doc }: { doc: GoodsReceiptWithLines }) {
  const [q, setQ] = useState('')
  // Không có quyền xem giá nhập: BE trả giá dòng = null (K8) → chỉ còn Mã | Tên | Số lượng.
  const seeCost = useCanSeeCost()
  const colCount = seeCost ? 7 : 3
  const byDrug = new Map(doc.lines.map((l) => [l.drugId, l]))
  const items = itemsFromDoc(doc).filter((it) => {
    const l = byDrug.get(it.drugId)
    return !q || containsVi(`${l?.drugCode ?? ''} ${l?.drugName ?? ''}`, q)
  })
  return (
    <div className='bg-background rounded-md border'>
      <div className='border-b p-2'>
        <Input className='h-8 max-w-xs' placeholder='Tìm mã hàng, tên hàng' aria-label='Lọc hàng trong phiếu'
          value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className='max-h-72 overflow-auto'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground sticky top-0 text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold'>
              <th className='text-start'>Mã hàng</th><th className='text-start'>Tên hàng</th>
              <th className='text-end'>Số lượng</th>
              {seeCost && (
                <>
                  <th className='text-end'>Đơn giá</th><th className='text-end'>Giảm giá</th>
                  <th className='text-end'>Giá nhập</th><th className='text-end'>Thành tiền</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={colCount} className='text-muted-foreground px-3 py-6 text-center'>Không có hàng khớp</td></tr>
            )}
            {items.map((it) => {
              const l = byDrug.get(it.drugId)
              const qty = itemQty(it)
              return (
                <Fragment key={it.key}>
                  <tr className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                    <td className='text-primary'>{l?.drugCode}</td>
                    <td>
                      {l?.drugName} <span className='text-muted-foreground text-xs'>({doc.lines.find((x) => x.drugId === it.drugId && x.unitId === it.unitId)?.unitName})</span>
                      {doc.itemNotes?.[it.drugId] && <p className='text-muted-foreground text-xs'>{doc.itemNotes[it.drugId]}</p>}
                    </td>
                    <td className='text-end tabular-nums'>{money(qty)}</td>
                    {seeCost && (
                      <>
                        <td className='text-end tabular-nums'>{money(it.unitCost)}</td>
                        <td className='text-end tabular-nums'>{money(it.discount)}</td>
                        <td className='text-end tabular-nums'>{money(it.unitCost - it.discount)}</td>
                        <td className='text-end font-medium tabular-nums'>{money(qty * (it.unitCost - it.discount))}</td>
                      </>
                    )}
                  </tr>
                  {it.lots.length > 0 && (
                    <tr className='[&>td]:px-3 [&>td]:pb-1.5'>
                      <td />
                      <td colSpan={colCount - 1} className='text-muted-foreground text-xs'>
                        {it.lots.map((lot) => (
                          <span key={lot.key} className='bg-muted me-1.5 inline-block rounded border px-1.5 py-0.5'>
                            {lot.lotNumber} · NSX {formatIsoDate(lot.mfgDate)} · HSD {formatIsoDate(lot.expDate)} · {money(lot.qty)}
                          </span>
                        ))}
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
