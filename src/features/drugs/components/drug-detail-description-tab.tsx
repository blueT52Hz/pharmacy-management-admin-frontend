import type { DrugListItem } from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { BeMissingIf } from './be-missing-if'

/** Một mục của tab: nhãn nhỏ + nội dung giữ xuống dòng. `beField` = tên trường có thể là minh hoạ. */
function Section({ title, value, beField }: { title: string; value?: string; beField?: string }) {
  return (
    <section className='space-y-1'>
      <h4 className='text-muted-foreground text-xs'>{title}</h4>
      <p className='text-sm whitespace-pre-wrap'>
        {value ? (beField ? <BeMissingIf field={beField}>{value}</BeMissingIf> : value) : '—'}
      </p>
    </section>
  )
}

/**
 * Tab "Mô tả, ghi chú" — giữ xuống dòng của textarea. Công dụng/Liều dùng/Bảo quản là trường BE có:
 * hiện khi có nội dung, và luôn hiện ở chế độ BE (để thấy chỗ còn trống).
 */
export function DrugDetailDescriptionTab({ drug }: { drug: DrugListItem }) {
  const showBeText = isProductFromBe() || Boolean(drug.indications || drug.dosageNote || drug.storageNote)
  return (
    <div className='space-y-4'>
      <div className='grid gap-4 md:grid-cols-2'>
        <Section title='Mô tả' value={drug.description} beField='description' />
        <Section title='Ghi chú đặt hàng' value={drug.orderNote} beField='orderNote' />
      </div>
      {showBeText && (
        <div className='grid gap-4 md:grid-cols-3'>
          <Section title='Công dụng' value={drug.indications} />
          <Section title='Liều dùng' value={drug.dosageNote} />
          <Section title='Bảo quản' value={drug.storageNote} />
        </div>
      )}
    </div>
  )
}
