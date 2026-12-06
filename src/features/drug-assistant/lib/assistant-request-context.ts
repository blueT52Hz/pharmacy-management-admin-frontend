import { useCartStore } from '@/stores/cart-store'
import { REAL_MODE_COMMANDS, type AssistantCommand } from '../api/assistant-contract'
import { parseCommand } from './composer-commands'

/** Ngữ cảnh gửi kèm câu hỏi ở chế độ thật: hàng trong giỏ đang mở và lệnh `/` nếu có. */
export function assistantRequestContext(question: string): {
  cart: { productId: string }[]
  command?: AssistantCommand
} {
  // `drugId` của dòng giỏ chính là id hàng hoá BE.
  const productIds = [...new Set(useCartStore.getState().lines.map((line) => line.drugId))]
  const name = parseCommand(question)?.name
  return {
    cart: productIds.map((productId) => ({ productId })),
    command: REAL_MODE_COMMANDS.find((command) => command === name),
  }
}
