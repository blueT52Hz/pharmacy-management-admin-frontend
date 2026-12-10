import type { ReactNode } from 'react'
import { z } from 'zod'

const dataSchema = z.object({ items: z.array(z.object({ productId: z.string(), hoatChat: z.string() })) })

export type SuggestedDrugItem = z.infer<typeof dataSchema>['items'][number]
/** Thẻ thuốc thuộc nghiệp vụ bán hàng nên do màn gọi vẽ; feature này chỉ đọc dữ liệu công cụ. */
export type RenderSuggestedDrugs = (items: SuggestedDrugItem[]) => ReactNode

/** Kết quả công cụ `de_xuat_thuoc`; dữ liệu sai dạng thì bỏ qua khung, không làm vỡ tin nhắn. */
export function AssistantSuggestedDrugsResult({ data, render }: { data: unknown; render: RenderSuggestedDrugs }) {
  const parsed = dataSchema.safeParse(data)
  return parsed.success ? render(parsed.data.items) : null
}
