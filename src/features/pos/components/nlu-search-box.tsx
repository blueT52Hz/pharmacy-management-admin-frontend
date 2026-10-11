import { useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import type { NluFilters } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useNluSearch } from '@/api/hooks/use-nlu-search'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { buildNluChips } from '../lib/nlu-filters'

type Props = {
  /** Filter hiện hành (đã qua chỉnh sửa chip), null khi chưa tìm / đã xoá bộ lọc. */
  onFiltersChange: (filters: NluFilters | null) => void
}

/**
 * Ô "Tìm bằng câu hỏi". Chỉ gọi khi bấm nút (không auto mỗi ký tự — bản thật
 * tốn tiền LLM mỗi lần). Server trả FILTER; hộp này hiện diễn giải + chip để
 * người dùng thấy hệ thống đã hiểu gì và sửa được, không phải hộp đen.
 */
export function NluSearchBox({ onFiltersChange }: Props) {
  const { data: categories } = useDrugCategories()
  const nlu = useNluSearch()
  const [text, setText] = useState('')
  const [filters, setFilters] = useState<NluFilters | null>(null)
  const [meta, setMeta] = useState<{ interpretation: string; confidence: number } | null>(null)

  const update = (next: NluFilters | null) => {
    setFilters(next)
    onFiltersChange(next)
  }

  const search = () => {
    const q = text.trim()
    if (!q || nlu.isPending) return
    nlu.mutate(q, {
      onSuccess: (res) => {
        setMeta({ interpretation: res.interpretation, confidence: res.confidence })
        update(res.filters)
      },
    })
  }

  const clearAll = () => {
    setText('')
    setMeta(null)
    nlu.reset()
    update(null)
  }

  const chips = filters ? buildNluChips(filters, categories ?? []) : []

  return (
    <div className='space-y-2'>
      <div className='flex gap-2'>
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') search()
          }}
          placeholder='Ví dụ: thuốc giảm đau dạng viên còn hàng dưới 50 nghìn'
        />
        <Button type='button' onClick={search} disabled={!text.trim() || nlu.isPending}>
          {nlu.isPending ? 'Đang tìm...' : 'Tìm'}
        </Button>
      </div>

      {nlu.isError && (
        <p className='text-destructive text-sm'>
          Không hiểu được câu hỏi lúc này. Hãy thử lại hoặc dùng ô tìm thường.
        </p>
      )}

      {filters && meta && (
        <div className='space-y-2 rounded-md border p-3 text-sm'>
          <p className='flex items-start gap-2'>
            <Sparkles className='mt-0.5 size-4 shrink-0' />
            <span>{meta.interpretation}</span>
          </p>
          {meta.confidence < 0.6 && (
            <p className='text-amber-700 dark:text-amber-400'>
              Chưa chắc đã hiểu đúng ý bạn, hãy kiểm tra lại các điều kiện bên dưới.
            </p>
          )}
          <div className='flex flex-wrap items-center gap-1.5'>
            {chips.length === 0 && (
              <span className='text-muted-foreground'>Không còn điều kiện lọc nào.</span>
            )}
            {chips.map((chip) => (
              <Badge key={chip.key} variant='secondary' className='gap-1'>
                {chip.label}
                <button
                  type='button'
                  aria-label={`Bỏ điều kiện ${chip.label}`}
                  onClick={() => update(chip.remove(filters))}
                >
                  <X className='size-3' />
                </button>
              </Badge>
            ))}
          </div>
          <Button type='button' variant='ghost' size='sm' onClick={clearAll}>
            Xoá bộ lọc
          </Button>
        </div>
      )}
    </div>
  )
}
