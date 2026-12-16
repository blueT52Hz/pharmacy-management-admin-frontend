import { HeartPulse, Pill, Utensils, type LucideIcon } from 'lucide-react'
import type { GuidanceSeverity, PublicGuidanceView } from '@/api/contract'
import {
  EditedTag,
  GuidanceWarningEntry,
  type Warning,
} from './guidance-warning-entry'

type Item = PublicGuidanceView['items'][number]

const SEVERITY_ORDER: Record<GuidanceSeverity, number> = {
  major: 0,
  moderate: 1,
  minor: 2,
  unknown: 3,
}

/** Một nhóm cảnh báo, mục nặng nhất xếp trước. */
function WarningGroup({
  title,
  warnings,
  icon: Icon,
}: {
  title: string
  warnings: Warning[]
  icon: LucideIcon
}) {
  if (warnings.length === 0) return null
  const sorted = [...warnings].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
  )
  return (
    <div className='mt-7'>
      <h3 className='flex items-center gap-2 font-bold text-[#0059cc]'>
        <Icon aria-hidden className='size-5 shrink-0' strokeWidth={1.75} />
        {title}
      </h3>
      <ul className='mt-2 divide-y divide-slate-200/80'>
        {sorted.map((w, i) => (
          <GuidanceWarningEntry key={i} {...w} />
        ))}
      </ul>
    </div>
  )
}

export function GuidanceDrugCard({ item }: { item: Item }) {
  // Boolean(...) để `{hasAnything && ...}` không render chữ "0" khi mọi danh sách đều rỗng.
  const hasAnything = Boolean(
    item.dosage ||
    item.pairInteractions.length ||
    item.diseaseWarnings.length ||
    item.foodWarnings.length
  )
  return (
    <section className='rounded-3xl bg-white px-4 pt-5 pb-3 shadow-[0_8px_32px_rgba(0,41,87,0.06)] ring-1 ring-[#002957]/5 sm:px-8 sm:pt-7 sm:pb-5'>
      <h2 className='text-xl leading-tight font-extrabold tracking-tight text-balance sm:text-2xl'>
        {item.productName}
      </h2>

      {item.dosage && (
        <div className='mt-4 rounded-xl bg-[#e6f1ff] p-4'>
          <p className='flex flex-wrap items-baseline gap-2 text-sm font-semibold text-[#002957]'>
            Liều dùng
            <EditedTag edited={item.dosage.edited} />
          </p>
          <p className='mt-1 text-lg leading-relaxed whitespace-pre-line'>
            {item.dosage.text}
          </p>
        </div>
      )}

      <WarningGroup
        icon={Pill}
        title='Dùng cùng thuốc khác trong đơn'
        warnings={item.pairInteractions.map((e) => ({
          title: e.otherProductName,
          severity: e.level,
          text: e.text,
          management: e.management,
          edited: e.edited,
        }))}
      />
      <WarningGroup
        icon={HeartPulse}
        title='Cần lưu ý nếu bạn có bệnh'
        warnings={item.diseaseWarnings.map((e) => ({
          ...e,
          title: e.diseaseName,
        }))}
      />
      <WarningGroup
        icon={Utensils}
        title='Cần lưu ý khi ăn uống'
        warnings={item.foodWarnings.map((e) => ({ ...e, title: e.foodName }))}
      />

      {!hasAnything && (
        <p className='mt-2 text-slate-600'>
          Chưa có dữ liệu hướng dẫn cho sản phẩm này. Hãy hỏi dược sĩ.
        </p>
      )}
      {hasAnything && !item.hasData && (
        <p className='mt-4 text-sm text-slate-500'>
          Chưa có dữ liệu tương tác cho sản phẩm này.
        </p>
      )}
    </section>
  )
}
