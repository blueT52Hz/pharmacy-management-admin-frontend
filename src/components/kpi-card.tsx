import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'

/** Ô số liệu dùng chung (tổng quan, báo cáo). `note` là dòng chú thích nhỏ dưới số. */
export function KpiCard({
  label,
  value,
  tone,
  note,
}: {
  label: string
  value: string | number
  tone?: string
  note?: string
}) {
  return (
    <Card className='py-3'>
      <CardContent className='px-4 text-start'>
        <div className='text-muted-foreground text-sm'>{label}</div>
        <div className={cn('text-2xl font-bold', tone)}>
          {typeof value === 'number' ? value.toLocaleString('vi-VN') : value}
        </div>
        {note && <p className='text-muted-foreground mt-1 text-xs'>{note}</p>}
      </CardContent>
    </Card>
  )
}
