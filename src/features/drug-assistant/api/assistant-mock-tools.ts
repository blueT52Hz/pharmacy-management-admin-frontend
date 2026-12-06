import type { DrugCategory } from '@/api/contract'
import { parseVietnameseQuery } from '@/mocks/domain/nlu'
import { COMPOSER_COMMANDS, parseCommand } from '../lib/composer-commands'
import type { AssistantChatInput, AssistantStreamEvent } from './assistant-contract'

const LOW_CONFIDENCE_NOTE = 'Chưa chắc đã hiểu đúng ý bạn, hãy kiểm tra lại các điều kiện bên dưới.'

const INTERACTION_REPLY =
  '**Dữ liệu mẫu.** Công cụ kiểm tra tương tác chưa được nối trong chat nên không có kết quả. Hãy xem cảnh báo tương tác ngay tại giỏ hàng.'

const CUSTOMER_REPLY =
  '**Dữ liệu mẫu.** Trợ lý chưa đọc hồ sơ khách hàng trong bản này. Hãy xem bệnh sử tại hoá đơn hoặc trang khách hàng.'

const text = (content: string): AssistantStreamEvent[] => [{ type: 'delta', text: content }]

export function searchByDescription(description: string, categories: DrugCategory[]): AssistantStreamEvent[] {
  const { filters, interpretation, confidence } = parseVietnameseQuery(description, categories)
  return [
    { type: 'drug-search', filters },
    ...text(confidence < 0.6 ? `${interpretation}\n\n${LOW_CONFIDENCE_NOTE}` : interpretation),
  ]
}

const searchByName = (name: string): AssistantStreamEvent[] => [
  { type: 'drug-search', filters: { q: name } },
  ...text(`Tra cứu ${name}`),
]

/**
 * Câu có lệnh `/` (trừ `/de-xuat`, do luồng chính trả). null = không phải lệnh.
 */
export function runMockCommand(
  { question, mentions }: AssistantChatInput,
  categories: DrugCategory[]
): AssistantStreamEvent[] | null {
  const command = parseCommand(question)
  if (!command) return null
  const { name, args } = command

  if (name === 'tim-thuoc') {
    return args
      ? searchByDescription(args, categories)
      : text('Gõ mô tả sau lệnh, ví dụ `/tim-thuoc thuốc dạng viên còn hàng`.')
  }
  if (name === 'tim-san-pham') {
    return args ? searchByName(args) : text('Gõ tên hàng sau lệnh, ví dụ `/tim-san-pham paracetamol`.')
  }
  if (name === 'ton-kho') {
    const drug = mentions?.find((m) => m.type === 'drug')?.label ?? args.replace(/^@/, '')
    return drug ? searchByName(drug) : text('Thêm tên thuốc sau lệnh, ví dụ gõ `/ton-kho @` rồi chọn thuốc.')
  }
  if (name === 'tuong-tac') return text(INTERACTION_REPLY)

  const known = COMPOSER_COMMANDS.map((c) => `- \`${c.usage}\` - ${c.label}`).join('\n')
  return text(`Không có công cụ \`/${name}\`. Các công cụ hiện có:\n\n${known}`)
}

/** Câu thường có nhắc đến thuốc thì tra đúng thuốc đó; chỉ nhắc khách thì nói rõ là chưa đọc hồ sơ. */
export function answerMentions({ mentions }: AssistantChatInput): AssistantStreamEvent[] | null {
  const drug = mentions?.find((m) => m.type === 'drug')
  if (drug) return searchByName(drug.label)
  return mentions?.length ? text(CUSTOMER_REPLY) : null
}
