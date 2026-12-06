/** Công cụ gọi bằng `/` trong câu hỏi. Lệnh được gửi nguyên văn, bên trả lời tự đọc. */
export const COMPOSER_COMMANDS = [
  { name: 'tim-thuoc', usage: '/tim-thuoc <câu hỏi>', label: 'Tra thông tin thuốc' },
  { name: 'tim-san-pham', usage: '/tim-san-pham <tên>', label: 'Tìm hàng trong nhà thuốc' },
  { name: 'de-xuat', usage: '/de-xuat', label: 'Đề xuất thuốc không kê đơn' },
  { name: 'tuong-tac', usage: '/tuong-tac', label: 'Kiểm tra tương tác trong giỏ' },
  { name: 'ton-kho', usage: '/ton-kho @thuốc', label: 'Xem tồn một thuốc' },
] as const

/**
 * Lệnh đầu tiên trong câu; phần chữ còn lại (trước và sau lệnh) là tham số. Ở giữa câu chỉ nhận lệnh có thật,
 * ở đầu câu thì lệnh lạ cũng nhận để báo danh sách công cụ.
 */
export function parseCommand(question: string): { name: string; args: string } | null {
  const text = question.trim()
  for (const match of text.matchAll(/(^|\s)\/([^\s/]+)(?=\s|$)/g)) {
    const name = match[2].toLowerCase()
    if (match.index !== 0 && !COMPOSER_COMMANDS.some((c) => c.name === name)) continue
    const before = text.slice(0, match.index).trim()
    const after = text.slice(match.index + match[0].length).trim()
    return { name, args: [before, after].filter(Boolean).join(' ') }
  }
  return null
}
