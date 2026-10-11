import type { ParsedPatient } from '@/api/contract'
import { Badge } from '@/components/ui/badge'

/**
 * Hồ sơ hệ thống ĐÃ HIỂU từ câu mô tả. Hiện cả phần không hiểu: dược sĩ phải
 * thấy hệ thống bỏ qua cụm nào để sửa câu mô tả, không được tưởng là đã xét.
 */
export function AnalysisPatientProfile({ patient }: { patient: ParsedPatient }) {
  const { recognized, unrecognized } = patient

  return (
    <section className='space-y-2'>
      <h3 className='text-sm font-semibold'>Hồ sơ bệnh nhân</h3>
      {recognized.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          Không nhận ra thông tin nào từ mô tả.
        </p>
      ) : (
        <div className='flex flex-wrap gap-1.5'>
          {recognized.map((r) => (
            <Badge key={r} variant='secondary' className='font-normal'>
              {r}
            </Badge>
          ))}
        </div>
      )}
      {unrecognized.length > 0 && (
        <div className='flex flex-wrap items-center gap-1.5 text-xs'>
          <span className='text-amber-700 dark:text-amber-400'>Chưa hiểu:</span>
          {unrecognized.map((u) => (
            <Badge
              key={u}
              variant='outline'
              className='border-dashed border-amber-500/60 font-normal'
            >
              {u}
            </Badge>
          ))}
        </div>
      )}
    </section>
  )
}
