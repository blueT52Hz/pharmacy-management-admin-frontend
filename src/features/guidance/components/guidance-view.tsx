import type { GuidanceSeverity, PublicGuidanceView } from '@/api/contract'

const SEVERITY_LABELS: Record<GuidanceSeverity, string> = {
  major: 'Nghiêm trọng',
  moderate: 'Trung bình',
  minor: 'Nhẹ',
  unknown: 'Chưa rõ mức độ',
}

const SEVERITY_CLASS: Record<GuidanceSeverity, string> = {
  major: 'bg-red-100 text-red-800',
  moderate: 'bg-amber-100 text-amber-800',
  minor: 'bg-slate-100 text-slate-700',
  unknown: 'bg-slate-100 text-slate-700',
}

type Item = PublicGuidanceView['items'][number]

function SeverityBadge({ severity }: { severity: GuidanceSeverity }) {
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${SEVERITY_CLASS[severity]}`}>
      {SEVERITY_LABELS[severity]}
    </span>
  )
}

function EditedTag({ edited }: { edited: boolean }) {
  return edited ? <span className='ms-2 text-xs text-slate-500'>(đã được nhà thuốc chỉnh)</span> : null
}

/** Một mục con (tương tác / lưu ý): tiêu đề + mức độ, nội dung nguyên văn, cách xử trí nếu có. */
function Entry(props: {
  title: string
  severity: GuidanceSeverity
  text: string
  management?: string
  edited: boolean
}) {
  return (
    <li className='rounded-md border border-slate-200 p-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <span className='font-medium'>{props.title}</span>
        <SeverityBadge severity={props.severity} />
        <EditedTag edited={props.edited} />
      </div>
      {/* Chỉ render dạng text: nội dung nhân viên sửa không bao giờ được hiểu là HTML. */}
      {props.text && <p className='mt-1 whitespace-pre-line text-sm'>{props.text}</p>}
      {props.management && (
        <p className='mt-1 whitespace-pre-line text-sm text-slate-600'>Cách xử trí: {props.management}</p>
      )}
    </li>
  )
}

function Section(props: { title: string; count: number; children: React.ReactNode }) {
  if (props.count === 0) return null
  return (
    <details className='mt-3 rounded-md border border-slate-200 p-3' open>
      <summary className='cursor-pointer font-medium'>
        {props.title} ({props.count})
      </summary>
      <p className='mt-1 text-xs text-slate-500'>Nguồn tham khảo (tiếng Anh), nội dung giữ nguyên văn.</p>
      <ul className='mt-2 space-y-2'>{props.children}</ul>
    </details>
  )
}

function DrugCard({ item }: { item: Item }) {
  // Boolean(...) để `{hasAnything && ...}` không render chữ "0" khi mọi danh sách đều rỗng.
  const hasAnything = Boolean(
    item.dosage || item.pairInteractions.length || item.diseaseWarnings.length || item.foodWarnings.length
  )
  return (
    <section className='rounded-lg border border-slate-300 bg-white p-4 shadow-sm'>
      <h2 className='text-lg font-semibold'>{item.productName}</h2>

      {item.dosage && (
        <div className='mt-3 rounded-md bg-emerald-50 p-3'>
          <div className='text-sm font-medium text-emerald-900'>
            Liều dùng
            <EditedTag edited={item.dosage.edited} />
          </div>
          <p className='mt-1 whitespace-pre-line text-base leading-relaxed'>{item.dosage.text}</p>
        </div>
      )}

      <Section title='Tương tác với thuốc khác trong đơn' count={item.pairInteractions.length}>
        {item.pairInteractions.map((e, i) => (
          <Entry
            key={i}
            title={`Dùng cùng ${e.otherProductName}`}
            severity={e.level}
            text={e.text}
            management={e.management}
            edited={e.edited}
          />
        ))}
      </Section>
      <Section title='Lưu ý với bệnh lý' count={item.diseaseWarnings.length}>
        {item.diseaseWarnings.map((e, i) => (
          <Entry key={i} title={e.diseaseName} severity={e.severity} text={e.text} edited={e.edited} />
        ))}
      </Section>
      <Section title='Lưu ý với thức ăn, đồ uống' count={item.foodWarnings.length}>
        {item.foodWarnings.map((e, i) => (
          <Entry
            key={i}
            title={e.foodName}
            severity={e.severity}
            text={e.text}
            management={e.management}
            edited={e.edited}
          />
        ))}
      </Section>

      {!hasAnything && (
        <p className='mt-3 text-sm text-slate-600'>Chưa có dữ liệu hướng dẫn cho sản phẩm này. Hãy hỏi dược sĩ.</p>
      )}
      {hasAnything && !item.hasData && (
        <p className='mt-3 text-xs text-slate-500'>Chưa có dữ liệu tương tác cho sản phẩm này.</p>
      )}
    </section>
  )
}

/**
 * Nội dung hướng dẫn dùng thuốc cho khách. Dùng chung cho trang công khai và bản xem trước khi nhân viên duyệt.
 * Một cột, chữ cơ bản 16px, đọc tốt trên điện thoại.
 */
export function GuidanceView({ view }: { view: PublicGuidanceView }) {
  return (
    <div className='mx-auto max-w-[480px] space-y-4 bg-slate-50 p-4 text-[16px] text-slate-900'>
      <header>
        <h1 className='text-xl font-bold'>Hướng dẫn dùng thuốc</h1>
        <p className='text-sm text-slate-600'>
          {view.branchName}
          {view.soldAt && ` - ${new Date(view.soldAt).toLocaleDateString('vi-VN')}`}
        </p>
      </header>

      {view.items.length === 0 && <p className='text-sm'>Đơn này chưa có nội dung hướng dẫn.</p>}
      {view.items.map((item, i) => (
        <DrugCard key={i} item={item} />
      ))}

      {view.sellerNote && (
        <section className='rounded-lg border border-sky-200 bg-sky-50 p-4'>
          <h2 className='text-sm font-semibold text-sky-900'>Ghi chú của nhà thuốc</h2>
          <p className='mt-1 whitespace-pre-line'>{view.sellerNote}</p>
        </section>
      )}

      <footer className='border-t border-slate-200 pt-3 text-xs text-slate-600'>{view.disclaimer}</footer>
    </div>
  )
}
