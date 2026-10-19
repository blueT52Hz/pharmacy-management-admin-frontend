import { useState } from 'react'
import { Package } from 'lucide-react'
import { DRUG_TYPE_LABELS, type DrugCategory, type DrugListItem } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { BeMissingIf } from './be-missing-if'

/** Đường dẫn nhóm từ gốc tới nhóm của hàng: "Thuốc >> Kháng sinh >> Beta-lactam". */
function categoryPath(categories: DrugCategory[] | undefined, id: string): string | undefined {
  if (!categories) return undefined
  const names: string[] = []
  const seen = new Set<string>()
  let cur = categories.find((c) => c.id === id)
  // seen chặn vòng lặp nếu dữ liệu cha–con lỗi.
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id)
    names.unshift(cur.name)
    cur = cur.parentId ? categories.find((c) => c.id === cur!.parentId) : undefined
  }
  return names.length ? names.join(' >> ') : undefined
}

/** Ảnh lớn + dải ảnh nhỏ bên trái (như KiotViet); không có ảnh thì hiện ô biểu tượng. */
function DrugImageGallery({ drug }: { drug: DrugListItem }) {
  const [active, setActive] = useState(0)
  const main = drug.images[active] ?? drug.images[0]
  return (
    <div className='space-y-2'>
      <div className='bg-muted flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border'>
        {main ? (
          <img src={main} alt={drug.name} className='size-full object-cover' />
        ) : (
          <Package className='text-muted-foreground size-10' aria-label='Chưa có ảnh' />
        )}
      </div>
      {drug.images.length > 1 && (
        <div className='flex flex-wrap gap-1.5'>
          {drug.images.map((src, i) => (
            <button
              key={i}
              type='button'
              aria-label={`Xem ảnh ${i + 1}`}
              onClick={() => setActive(i)}
              className={cn('size-9 overflow-hidden rounded border', i === active && 'ring-primary ring-2')}
            >
              <img src={src} alt='' className='size-full object-cover' />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Tên, đường dẫn nhóm và các chip tính chất hàng. */
function DrugTitleBlock({ drug, categories }: { drug: DrugListItem; categories?: DrugCategory[] }) {
  const path = categoryPath(categories, drug.categoryId)
  // field = tên trường nguồn của chip: chế độ BE chip của trường BE chưa có hiện đỏ gạch ngang.
  const chips = [
    { text: DRUG_TYPE_LABELS[drug.type], field: 'type' },
    drug.isPrescriptionOnly && { text: 'Kê đơn', field: 'isPrescriptionOnly' },
    drug.isControlled && { text: 'Kiểm soát đặc biệt', field: 'isControlled' },
    { text: drug.trackLots ? 'Quản lý theo lô, HSD' : 'Không theo lô', field: 'trackLots' },
  ].filter(Boolean) as { text: string; field: string }[]

  return (
    <div className='space-y-1.5'>
      <h3 className='text-lg font-semibold'>{drug.name}</h3>
      <p className='text-muted-foreground text-sm'>Nhóm hàng: {path ?? '—'}</p>
      <div className='flex flex-wrap gap-1.5'>
        {chips.map((c) => (
          <Badge key={c.text} variant='secondary' className='font-normal'>
            <BeMissingIf field={c.field}>{c.text}</BeMissingIf>
          </Badge>
        ))}
        {drug.status === 'inactive' && <Badge variant='destructive' className='font-normal'>Ngừng kinh doanh</Badge>}
      </div>
    </div>
  )
}

export { DrugImageGallery, DrugTitleBlock }
