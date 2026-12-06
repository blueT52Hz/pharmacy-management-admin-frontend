import { z } from 'zod'
import { formatIsoDate } from '@/lib/format-display'

const stockSchema = z.object({
  productId: z.string(),
  name: z.string(),
  unit: z.string(),
  tonThucTe: z.number(),
  coTheBan: z.number(),
  lots: z.array(
    z.object({
      branch: z.string().optional(),
      lotNumber: z.string(),
      expiryDate: z.string(),
      quantity: z.number(),
      status: z.string(),
      isExpired: z.boolean(),
      isSellable: z.boolean(),
    })
  ),
  conThem: z.number().default(0),
})
type Lot = z.infer<typeof stockSchema>['lots'][number]

const STATUS_LABELS: Record<string, string> = { QUARANTINE: 'Cách ly', RECALLED: 'Thu hồi' }

function lotStatus(lot: Lot): string {
  if (STATUS_LABELS[lot.status]) return STATUS_LABELS[lot.status]
  if (lot.isExpired) return 'Hết hạn'
  return lot.isSellable ? 'Bán được' : 'Không bán được'
}

/** Kết quả công cụ xem tồn kho: tổng và các lô theo hạn gần nhất. */
export function AssistantStockResult({ data }: { data: unknown }) {
  const parsed = stockSchema.safeParse(data)
  if (!parsed.success) return null
  const stock = parsed.data

  return (
    <div className='space-y-2 rounded-md border p-3 text-xs'>
      <p className='font-medium'>{stock.name}</p>
      <p>
        Có thể bán: <span className='font-semibold'>{stock.coTheBan} {stock.unit}</span>
        <span className='text-muted-foreground'> · Thực tế trong kho: {stock.tonThucTe} {stock.unit}</span>
      </p>
      {stock.lots.length > 0 && (
        <div className='overflow-x-auto'>
          <table className='w-full text-left'>
            <thead className='text-muted-foreground'>
              <tr>
                <th className='py-1 pe-2 font-medium'>Số lô</th>
                <th className='py-1 pe-2 font-medium'>Hạn dùng</th>
                <th className='py-1 pe-2 text-right font-medium'>Số lượng</th>
                <th className='py-1 font-medium'>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {stock.lots.map((lot, index) => (
                <tr key={`${lot.branch ?? ''}-${lot.lotNumber}-${index}`} className='border-t'>
                  <td className='py-1 pe-2'>
                    {lot.lotNumber}
                    {lot.branch && <span className='text-muted-foreground block'>{lot.branch}</span>}
                  </td>
                  <td className='py-1 pe-2'>{formatIsoDate(lot.expiryDate)}</td>
                  <td className='py-1 pe-2 text-right tabular-nums'>{lot.quantity}</td>
                  <td className={lot.isSellable ? 'py-1' : 'text-destructive py-1'}>{lotStatus(lot)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {stock.conThem > 0 && <p className='text-muted-foreground'>Còn {stock.conThem} lô khác chưa liệt kê.</p>}
    </div>
  )
}
