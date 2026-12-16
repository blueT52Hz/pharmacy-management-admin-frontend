import { ChevronDown } from 'lucide-react'
import type { GuidanceSeverity } from '@/api/contract'

const SEVERITY_LABELS: Record<GuidanceSeverity, string> = {
  major: 'Nghiêm trọng',
  moderate: 'Trung bình',
  minor: 'Nhẹ',
  unknown: 'Chưa rõ',
}

export type Warning = {
  title: string
  severity: GuidanceSeverity
  text: string
  management?: string
  edited: boolean
}

export function EditedTag({ edited }: { edited: boolean }) {
  return edited ? (
    <span className='text-sm font-normal text-slate-500'>
      (đã được nhà thuốc chỉnh)
    </span>
  ) : null
}

/**
 * Một cảnh báo trên đúng một dòng, chạm để đọc. Ngoài danh sách chỉ đánh dấu mức nghiêm trọng (chữ đỏ) để mắt không bị
 * phân tán; mức độ của các mục còn lại ghi ở phần mở ra.
 */
export function GuidanceWarningEntry({
  title,
  severity,
  text,
  management,
  edited,
}: Warning) {
  return (
    <li>
      <details
        className='group'
        onToggle={({ currentTarget }) => {
          if (
            !currentTarget.open &&
            currentTarget.getBoundingClientRect().top < 0
          ) {
            currentTarget.scrollIntoView({ block: 'start' })
          }
        }}
      >
        <summary className='-mx-2 flex min-h-13 cursor-pointer list-none items-center gap-2 rounded-xl bg-white px-2 py-3 outline-offset-2 transition-colors group-open:sticky group-open:top-0 group-open:z-10 group-open:bg-[#e6f1ff] group-open:text-[#002957] hover:bg-[#e6f1ff] focus-visible:outline-2 focus-visible:outline-[#0059cc] active:bg-blue-100 sm:gap-3 [&::-webkit-details-marker]:hidden'>
          <span className='min-w-0 flex-1 leading-snug font-medium first-letter:uppercase'>
            {title}
          </span>
          {severity === 'major' && (
            <span className='shrink-0 rounded-lg bg-rose-50 px-2 py-1 text-[13px] font-bold whitespace-nowrap text-rose-800'>
              {SEVERITY_LABELS.major}
            </span>
          )}
          <ChevronDown
            aria-hidden
            className='size-5 shrink-0 text-slate-500 group-open:rotate-180 group-open:text-[#0059cc] motion-safe:transition-transform motion-safe:duration-200'
          />
        </summary>
        {/* Chỉ render dạng text: nội dung nhân viên sửa không bao giờ được hiểu là HTML. */}
        <div className='space-y-4 pt-3 pb-5 leading-7 text-slate-700'>
          {severity !== 'major' && (
            <p className='text-sm text-slate-500'>
              Mức độ: {SEVERITY_LABELS[severity]}
            </p>
          )}
          {text && <p className='whitespace-pre-line'>{text}</p>}
          {management && (
            <p className='border-s-2 border-[#006fff] ps-4 whitespace-pre-line'>
              <span className='block font-bold text-[#002957]'>
                Cách xử trí
              </span>
              {management}
            </p>
          )}
          <EditedTag edited={edited} />
        </div>
      </details>
    </li>
  )
}
