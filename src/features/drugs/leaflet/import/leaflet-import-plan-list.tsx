import { AlertTriangle, CheckCircle2, MinusCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LeafletPagedRegion } from '../leaflet-paged-region'
import { usePagedList } from '@/hooks/use-paged-list'
import type { ImportPlan, PlanItem } from './plan-leaflet-import'

const KIND_LABEL = { IMAGES: 'ảnh', PDF: 'PDF', DOCX: 'DOCX' } as const

function describe(item: PlanItem) {
  if (!item.kind) return null
  return item.kind === 'IMAGES' ? `${item.imageCount} ảnh` : KIND_LABEL[item.kind]
}

const ICONS = {
  OK: <CheckCircle2 className='size-4 shrink-0 text-emerald-600' />,
  ERROR: <AlertTriangle className='text-destructive size-4 shrink-0' />,
  SKIPPED: <MinusCircle className='text-muted-foreground size-4 shrink-0' />,
}

/** Danh sách xem trước: "Phát hiện N thuốc" kèm mục lỗi/bỏ qua và lý do. */
const PAGE_SIZE = 10

export function LeafletImportPlanList({ plan }: { plan: ImportPlan }) {
  const paged = usePagedList(plan.items, PAGE_SIZE)
  return (
    <div className='flex min-h-0 flex-1 flex-col gap-2'>
      <p className='shrink-0 text-sm font-medium'>
        Phát hiện {plan.count} thuốc
        {plan.errors > 0 && <span className='text-destructive'> - {plan.errors} mục lỗi</span>}
        {plan.skipped > 0 && <span className='text-muted-foreground'> - {plan.skipped} mục bỏ qua</span>}
      </p>
      {plan.errors > 0 && plan.count > 0 && (
        <p className='text-muted-foreground shrink-0 text-xs'>Mục lỗi sẽ bị bỏ qua khi tải lên, các thuốc hợp lệ vẫn được tạo.</p>
      )}
      <LeafletPagedRegion paged={paged} pageSize={PAGE_SIZE}>
      <ul className='divide-y text-sm'>
        {paged.pageItems.map((item) => (
          <li key={`${item.status}-${item.source}`} className='flex items-start gap-2 px-3 py-2'>
            {ICONS[item.status]}
            <div className='min-w-0 flex-1'>
              <p className='truncate' title={item.source}>{item.source}</p>
              {item.reason && (
                <p className={cn('text-xs', item.status === 'ERROR' ? 'text-destructive' : 'text-muted-foreground')}>
                  {item.reason}
                </p>
              )}
            </div>
            <span className='text-muted-foreground shrink-0 text-xs'>{describe(item)}</span>
          </li>
        ))}
      </ul>
      </LeafletPagedRegion>
    </div>
  )
}
