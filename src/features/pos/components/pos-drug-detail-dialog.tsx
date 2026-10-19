import type { DrugWithUnits, Unit } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type Props = {
  drug?: DrugWithUnits
  units: Unit[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Menu ⋮ → "Xem chi tiết": thông tin hàng ngay tại quầy, không rời màn bán. */
export function PosDrugDetailDialog({ drug, units, open, onOpenChange }: Props) {
  if (!drug) return null
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? '?'
  const rows: [string, string][] = [
    ['Mã hàng', drug.code],
    ['Hoạt chất', [drug.genericName, drug.strength].filter(Boolean).join(' ')],
    ['Quy cách', drug.packaging],
    ['Hãng sản xuất', drug.manufacturer],
    ['Nước sản xuất', drug.countryOfOrigin],
    ['Số đăng ký', drug.registrationNumber],
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle className='flex flex-wrap items-center gap-2'>
            {drug.name}
            {drug.isPrescriptionOnly && <Badge variant='secondary'>Kê đơn</Badge>}
            {drug.isControlled && <Badge variant='destructive'>Kiểm soát</Badge>}
          </DialogTitle>
          <DialogDescription className='sr-only'>Thông tin hàng hóa</DialogDescription>
        </DialogHeader>
        <div className='flex gap-4'>
          {drug.images[0] && (
            <img src={drug.images[0]} alt='' className='size-24 shrink-0 rounded border object-cover' />
          )}
          <dl className='grid flex-1 grid-cols-[7rem_1fr] gap-x-3 gap-y-1 text-sm'>
            {rows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className='contents'>
                <dt className='text-muted-foreground'>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <table className='w-full text-sm'>
          <thead className='text-muted-foreground border-b text-xs'>
            <tr>
              <th className='py-1 text-start font-normal'>Đơn vị</th>
              <th className='py-1 text-end font-normal'>Quy đổi</th>
              <th className='py-1 text-end font-normal'>Giá bán</th>
            </tr>
          </thead>
          <tbody>
            {drug.conversions.map((c) => (
              <tr key={c.unitId} className='border-b last:border-0'>
                <td className='py-1'>{unitName(c.unitId)}</td>
                <td className='py-1 text-end'>{c.factor} {unitName(drug.baseUnitId).toLowerCase()}</td>
                <td className='py-1 text-end'>{formatMoney(c.sellPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DialogContent>
    </Dialog>
  )
}
