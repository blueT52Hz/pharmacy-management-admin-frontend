import type { DrugListItem } from '@/api/contract'

/** Tab "Mô tả, ghi chú" — giữ xuống dòng của textarea. */
export function DrugDetailDescriptionTab({ drug }: { drug: DrugListItem }) {
  return (
    <div className='grid gap-4 md:grid-cols-2'>
      <section className='space-y-1'>
        <h4 className='text-muted-foreground text-xs'>Mô tả</h4>
        <p className='text-sm whitespace-pre-wrap'>{drug.description || '—'}</p>
      </section>
      <section className='space-y-1'>
        <h4 className='text-muted-foreground text-xs'>Ghi chú đặt hàng</h4>
        <p className='text-sm whitespace-pre-wrap'>{drug.orderNote || '—'}</p>
      </section>
    </div>
  )
}
