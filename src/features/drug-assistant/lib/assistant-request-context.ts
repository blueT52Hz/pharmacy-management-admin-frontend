import { useCartStore } from '@/stores/cart-store'
import { REAL_MODE_COMMANDS, type AssistantCommand, type AssistantCustomerRef } from '../api/assistant-contract'
import { useAssistantChatStore } from './assistant-chat-store'
import { parseCommand } from './composer-commands'

/**
 * Ngữ cảnh gửi kèm câu hỏi ở chế độ thật: hàng trong giỏ đang mở (mỗi dòng giỏ một mục kèm nhãn "Mua cho", để AI
 * phân biệt thuốc mua cho ai), khách đang xem hồ sơ và lệnh `/` nếu có.
 */
export function assistantRequestContext(question: string): {
  cart: { productId: string; forWhom?: string }[]
  customer?: AssistantCustomerRef
  command?: AssistantCommand
} {
  // `drugId` của dòng giỏ chính là id hàng hoá BE. Cùng hàng ở hai dòng "Mua cho" khác nhau thì giữ cả hai.
  const seen = new Set<string>()
  const cart = useCartStore.getState().lines.flatMap((line) => {
    const forWhom = line.forWhom?.trim() || undefined
    const key = `${line.drugId}|${forWhom?.toLowerCase() ?? ''}`
    if (seen.has(key)) return []
    seen.add(key)
    return [{ productId: line.drugId, forWhom }]
  })
  const active = useAssistantChatStore.getState().activeCustomer
  const name = parseCommand(question)?.name
  return {
    cart,
    customer: active ? { id: active.id, lookupPhone: active.lookupPhone } : undefined,
    command: REAL_MODE_COMMANDS.find((command) => command === name),
  }
}
