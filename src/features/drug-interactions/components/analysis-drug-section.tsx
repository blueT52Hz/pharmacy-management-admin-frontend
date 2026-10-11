import {
  ANALYSIS_VERDICT_LABELS,
  type DrugAnalysisItem,
  type DrugAnalysisResponse,
  type InteractionWarning,
} from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import {
  InteractionWarningCard,
  InteractionWarningList,
} from '@/components/interaction-warning-list'
import { VERDICT_STYLES } from './analysis-verdict-banner'

/** Cảnh báo giữa NHIỀU thuốc (trùng hoạt chất, tương tác cặp) — hiện ở khối riêng, không lặp trong từng thuốc. */
export const isMultiDrugWarning = (w: InteractionWarning) => w.drugIds.length > 1

function DrugRow({
  item,
  warnings,
  hasPatient,
  assessed,
}: {
  item: DrugAnalysisItem
  warnings: InteractionWarning[]
  hasPatient: boolean
  /** false khi không có luật nào chạy được trên thuốc này → không gắn nhãn kết luận. */
  assessed: boolean
}) {
  const own = warnings.filter((w) => !isMultiDrugWarning(w) && w.drugIds.includes(item.drugId))
  const shared = warnings.filter((w) => isMultiDrugWarning(w) && w.drugIds.includes(item.drugId))
  const style = VERDICT_STYLES[item.verdict]
  const Icon = style.icon

  return (
    <li className='space-y-2 py-3 first:pt-0 last:pb-0'>
      <div className='flex flex-wrap items-start gap-2'>
        <div className='min-w-0 flex-1'>
          <p className='font-medium'>{item.drugName}</p>
          <p className='text-muted-foreground text-xs'>
            {item.genericName} {item.strength}
          </p>
        </div>
        {item.isPrescriptionOnly && <Badge variant='outline'>Kê đơn</Badge>}
        {assessed && (
          <Badge variant='outline' className={cn('gap-1', style.text)}>
            <Icon className='size-3.5' aria-hidden />
            {ANALYSIS_VERDICT_LABELS[item.verdict]}
          </Badge>
        )}
      </div>

      {own.map((w) => (
        <InteractionWarningCard key={w.id} warning={w} hideDrugNames />
      ))}

      {/* Không có mô tả bệnh nhân thì chưa hề kiểm chống chỉ định/dị ứng — không được nói "không có". */}
      {own.length === 0 && (
        <p className='text-muted-foreground text-sm'>
          {hasPatient
            ? 'Không có chống chỉ định hay dị ứng với hồ sơ này.'
            : 'Chưa kiểm chống chỉ định, dị ứng vì không có mô tả bệnh nhân.'}
        </p>
      )}
      {shared.length > 0 && (
        <p className='text-muted-foreground text-xs'>
          Có trong {shared.length} cảnh báo giữa các thuốc bên dưới.
        </p>
      )}
    </li>
  )
}

/** Từng thuốc với hồ sơ bệnh nhân, rồi khối giữa các thuốc (chỉ khi có từ 2 thuốc). */
export function AnalysisDrugSection({ result }: { result: DrugAnalysisResponse }) {
  const multi = result.warnings.filter(isMultiDrugWarning)

  return (
    <>
      <section className='space-y-2'>
        <h3 className='text-sm font-semibold'>Theo từng thuốc</h3>
        <ul className='divide-y rounded-lg border px-4 py-3'>
          {result.drugs.map((d) => (
            <DrugRow
              key={d.drugId}
              item={d}
              warnings={result.warnings}
              hasPatient={result.patient !== null}
              assessed={result.patient !== null || result.drugs.length > 1}
            />
          ))}
        </ul>
      </section>

      {result.drugs.length > 1 && (
        <section className='space-y-2'>
          <h3 className='text-sm font-semibold'>Giữa các thuốc</h3>
          {multi.length === 0 ? (
            <p className='text-muted-foreground text-sm'>
              Không phát hiện trùng hoạt chất hay tương tác giữa các thuốc.
            </p>
          ) : (
            <InteractionWarningList warnings={multi} showGroupHeadings={false} />
          )}
        </section>
      )}
    </>
  )
}
