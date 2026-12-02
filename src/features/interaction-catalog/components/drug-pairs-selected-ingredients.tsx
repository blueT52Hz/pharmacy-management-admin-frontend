import { AlertTriangle } from 'lucide-react'
import type { MappingIngredient } from '@/api/hooks/use-interaction-catalog'
import { Badge } from '@/components/ui/badge'

/**
 * Hoạt chất của thuốc đã chọn, đặt cạnh ô chọn thuốc. Hoạt chất chưa khớp DDInter viền đứt màu cảnh báo; nếu vẫn còn
 * hoạt chất khớp thì nhắc kết quả có thể thiếu.
 */
export function DrugPairsSelectedIngredients({ ingredients }: { ingredients: MappingIngredient[] }) {
  if (!ingredients.length) return <span className='text-muted-foreground text-sm'>Thuốc không ghi hoạt chất</span>
  const unmatched = ingredients.filter((i) => !i.ddinterId).length

  return (
    <div className='flex flex-wrap items-center gap-1.5 text-sm'>
      <span className='text-muted-foreground'>Hoạt chất</span>
      {ingredients.map((i) =>
        i.ddinterId ? (
          <Badge key={i.order} variant='secondary'>{i.ddinterDrug ?? i.name}</Badge>
        ) : (
          <Badge key={i.order} variant='outline' className='border-dashed border-amber-500 text-amber-700 dark:text-amber-400'>
            {i.name}
          </Badge>
        )
      )}
      {unmatched > 0 && unmatched < ingredients.length && (
        <span className='flex items-center gap-1 text-amber-600 dark:text-amber-400'>
          <AlertTriangle className='size-4 shrink-0' />
          {unmatched} hoạt chất chưa khớp, kết quả có thể thiếu
        </span>
      )}
    </div>
  )
}
