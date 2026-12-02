import type { HealthSummaryCategory, HealthSummaryItem, HealthSummarySource, HealthSummarySubject } from '@/api/contract'
import { scrollToHealthRecord } from './health-summary-scroll'

/** Thứ tự và nhãn hiển thị các nhóm ý (khoá khớp BE). */
const CATEGORY_LABELS: { key: HealthSummaryCategory; label: string }[] = [
  { key: 'conditions', label: 'Bệnh' },
  { key: 'symptoms', label: 'Triệu chứng' },
  { key: 'allergies', label: 'Dị ứng' },
  { key: 'chronic', label: 'Bệnh nền' },
  { key: 'medications', label: 'Thuốc' },
]

/** `YYYY-MM-DD` -> `DD/MM/YYYY` (sai dạng thì giữ nguyên). */
const formatSourceDate = (date: string) => {
  const [y, m, d] = date.split('-')
  return y && m && d ? `${d}/${m}/${y}` : date
}

/**
 * Nguồn của một ý. Bản bệnh sử: bấm để cuộn tới đúng bản trong danh sách gốc bên dưới. Dòng đơn mua thuốc: không có
 * hàng nào để cuộn tới nên chỉ là chữ kèm ngày.
 */
function SourceChip({ source }: { source: HealthSummarySource }) {
  const date = formatSourceDate(source.date)
  if (source.kind === 'purchase') return <span>Mua {date}</span>
  return (
    <button type='button' className='text-primary underline-offset-2 hover:underline'
      onClick={() => scrollToHealthRecord(source.id)}>
      Bệnh sử {date}
    </button>
  )
}

function SummaryItemRow({ item }: { item: HealthSummaryItem }) {
  return (
    <li className='space-y-0.5'>
      <span>{item.text}</span>{' '}
      <span className='text-muted-foreground text-xs'>
        [{item.sources.length} nguồn]
        {item.sources.map((s, i) => (
          <span key={`${i}-${s.kind}-${s.id}`}>{i === 0 ? ': ' : ', '}<SourceChip source={s} /></span>
        ))}
      </span>
    </li>
  )
}

/** Một đối tượng ("Mua cho"): nhãn chuẩn, các nhãn đã gộp, và các ý theo nhóm (nhóm rỗng bỏ qua). */
export function HealthSummarySubjectBlock({ subject }: { subject: HealthSummarySubject }) {
  return (
    <section className='space-y-1.5'>
      <h4 className='text-sm font-semibold'>
        {subject.label}
        {subject.aliases.length > 0 && (
          <span className='text-muted-foreground ms-1 text-xs font-normal'>(còn gọi: {subject.aliases.join(', ')})</span>
        )}
      </h4>
      {CATEGORY_LABELS.map(({ key, label }) =>
        subject[key].length > 0 ? (
          <div key={key} className='text-sm'>
            <p className='text-muted-foreground text-xs font-medium uppercase'>{label}</p>
            <ul className='ms-4 list-disc space-y-0.5'>
              {subject[key].map((item, i) => <SummaryItemRow key={`${i}-${item.text}`} item={item} />)}
            </ul>
          </div>
        ) : null
      )}
    </section>
  )
}
