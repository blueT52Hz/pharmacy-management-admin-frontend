import { createPortal } from 'react-dom'
import {
  INTERACTION_KIND_LABELS,
  INTERACTION_SEVERITY_LABELS,
  type InteractionWarning,
} from '@/api/contract'
import { formatVnDateTime } from '@/lib/vn-time'

/**
 * Bản in kết quả tra cứu — cùng cách với in hoá đơn: một bản sao render qua
 * portal dưới <body>, ẩn trên màn hình; khi in thì ẩn mọi phần tử con khác của
 * <body> (sidebar, header) và chỉ để lại bản sao này. Không in bối cảnh bệnh
 * nhân (dữ liệu sức khoẻ) ra giấy.
 */
const PRINT_CSS = `
.interaction-print-root { display: none; }
@media print {
  @page { size: A4; margin: 15mm; }
  body > *:not(.interaction-print-root) { display: none !important; }
  .interaction-print-root { display: block !important; color: #000; background: #fff; font-size: 12px; }
}
`

type Props = {
  drugNames: string[]
  warnings: InteractionWarning[]
  checkedAt: string
}

export function InteractionPrintSheet({ drugNames, warnings, checkedAt }: Props) {
  return createPortal(
    <div className='interaction-print-root'>
      <style>{PRINT_CSS}</style>
      <h1 style={{ fontSize: 16, fontWeight: 700 }}>Kết quả tra cứu tương tác thuốc</h1>
      <p>Thuốc kiểm tra: {drugNames.join(', ')}</p>
      <p>Thời điểm: {formatVnDateTime(checkedAt, { seconds: true })}</p>
      <hr style={{ margin: '8px 0' }} />
      {warnings.length === 0 ? (
        <p>Không phát hiện tương tác theo CSDL tương tác.</p>
      ) : (
        warnings.map((w) => (
          <div key={w.id} style={{ marginBottom: 10, breakInside: 'avoid' }}>
            <p style={{ fontWeight: 700 }}>
              [{INTERACTION_SEVERITY_LABELS[w.severity]}] {INTERACTION_KIND_LABELS[w.kind]}:{' '}
              {w.drugNames.join(' + ')}
            </p>
            <p>{w.description}</p>
            <p>Khuyến nghị: {w.recommendation}</p>
            <p style={{ fontStyle: 'italic' }}>Nguồn: {w.reference} (Theo CSDL tương tác)</p>
          </div>
        ))
      )}
      <hr style={{ margin: '8px 0' }} />
      <p style={{ fontStyle: 'italic' }}>
        Kết quả chỉ để tham khảo, không thay thế chỉ định của bác sĩ hoặc tư vấn của dược sĩ.
      </p>
    </div>,
    document.body
  )
}
