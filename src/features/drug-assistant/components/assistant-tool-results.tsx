import type { AssistantToolResult } from '../api/assistant-contract'
import { AssistantCustomerHealthResult } from './assistant-customer-health-result'
import { AssistantInteractionResult } from './assistant-interaction-result'
import { AssistantStockResult } from './assistant-stock-result'
import { AssistantSuggestedDrugsResult, type RenderSuggestedDrugs } from './assistant-suggested-drugs-result'

type ViewProps = { data: unknown; renderSuggestedDrugs: RenderSuggestedDrugs }

/** Công cụ có khung riêng; công cụ khác (vd tìm sản phẩm) chỉ là bước trung gian của AI nên không vẽ. */
const VIEWS: Record<string, { title: string; View: (props: ViewProps) => React.ReactNode }> = {
  kiem_tra_tuong_tac: { title: 'Kiểm tra tương tác', View: AssistantInteractionResult },
  xem_ton_kho: { title: 'Tồn kho', View: AssistantStockResult },
  xem_ho_so_khach: { title: 'Hồ sơ khách', View: AssistantCustomerHealthResult },
  de_xuat_thuoc: {
    title: 'Thuốc đề xuất',
    View: ({ data, renderSuggestedDrugs }) => (
      <AssistantSuggestedDrugsResult data={data} render={renderSuggestedDrugs} />
    ),
  },
}

/** Khung dữ liệu gốc của các công cụ AI đã gọi, để người dùng đối chiếu với câu trả lời. */
export function AssistantToolResults({
  results,
  renderSuggestedDrugs,
}: {
  results: AssistantToolResult[]
  renderSuggestedDrugs: RenderSuggestedDrugs
}) {
  const shown = results.filter((result) => VIEWS[result.name])
  if (!shown.length) return null

  return (
    <div className='mt-2 space-y-2'>
      {shown.map((result, index) => {
        const { title, View } = VIEWS[result.name]
        const key = `${result.callId}-${index}`
        if (result.truncated) {
          return <p key={key} className='text-muted-foreground text-xs'>{title}: kết quả quá lớn, không lưu.</p>
        }
        if (!result.ok) {
          return <p key={key} className='text-destructive text-xs'>{title}: {result.error ?? 'không lấy được dữ liệu'}</p>
        }
        return <View key={key} data={result.data} renderSuggestedDrugs={renderSuggestedDrugs} />
      })}
    </div>
  )
}
