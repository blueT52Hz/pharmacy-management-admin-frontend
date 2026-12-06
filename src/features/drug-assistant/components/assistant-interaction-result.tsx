import { CircleHelp } from 'lucide-react'
import { beSafetyCheckSchema, fromBeSafetyCheck } from '@/api/adapters/be-safety-adapter'
import { InteractionWarningList } from '@/components/interaction-warning-list'

/** Kết quả công cụ kiểm tra tương tác, hiện cùng thẻ cảnh báo như màn bán hàng. */
export function AssistantInteractionResult({ data }: { data: unknown }) {
  // Data sai dạng (BE đổi, dòng lịch sử cũ) thì bỏ khung, không làm vỡ tin nhắn.
  if (!beSafetyCheckSchema.safeParse(data).success) return null
  const { warnings, unchecked = [] } = fromBeSafetyCheck(data)

  return (
    <div className='space-y-2'>
      {warnings.length > 0 ? (
        <InteractionWarningList warnings={warnings} />
      ) : (
        <p className='text-muted-foreground rounded-md border p-3 text-xs'>
          Không ghi nhận cảnh báo tương tác giữa các thuốc đã kiểm tra được.
        </p>
      )}
      {unchecked.length > 0 && (
        <div className='bg-muted/20 rounded-md border border-dashed p-3 text-xs'>
          <p className='flex items-center gap-1.5 font-medium'>
            <CircleHelp className='size-3.5' aria-hidden />
            Chưa kiểm tra được
          </p>
          <ul className='mt-1 space-y-0.5'>
            {unchecked.map((item) => (
              <li key={item.drugId}>
                {item.drugName}: <span className='text-muted-foreground'>{item.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
