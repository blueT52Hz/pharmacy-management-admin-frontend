import type { AssistantMention } from '../api/assistant-contract'

/** Tên thuốc / tên khách có dấu cách nên cho gõ nhiều từ, nhưng quá dài thì coi là câu thường. */
const QUERY_MAX_CHARS = 40

export interface ComposerMenuItem {
  key: string
  group: string
  label: string
  hint?: string
  /** Chữ chèn vào ô nhập thay cho đoạn đang gõ. */
  insert: string
  mention?: AssistantMention
}

export interface ComposerTrigger {
  kind: '@' | '/'
  query: string
  /** Vị trí ký tự `@` / `/` trong ô nhập. */
  start: number
}

/** Đoạn ngay trước con trỏ có đang gọi danh sách `@` hoặc `/` không. */
export function findTrigger(text: string, caret: number, picked: AssistantMention[]): ComposerTrigger | null {
  const head = text.slice(0, caret)
  // `/` ở đầu câu hoặc sau dấu cách; dính liền chữ (vd "mg/ml") thì không phải lệnh.
  const command = /(?:^|\s)\/([^\s/]*)$/.exec(head)
  if (command) return { kind: '/', query: command[1], start: head.length - command[1].length - 1 }

  const start = head.lastIndexOf('@')
  // `@` dính liền chữ phía trước (vd email) thì bỏ qua.
  if (start < 0 || (start > 0 && !/\s/.test(head[start - 1]))) return null
  const query = head.slice(start + 1)
  if (query.length > QUERY_MAX_CHARS || /^\s|\s\s|\n/.test(query)) return null
  // Đã chèn xong và đang gõ tiếp phía sau.
  if (picked.some((m) => query.startsWith(`${m.label} `))) return null
  return { kind: '@', query, start }
}

/** Thay đoạn đang gõ bằng mục đã chọn, trả về chữ mới và vị trí con trỏ. */
export function applyMenuItem(text: string, caret: number, trigger: ComposerTrigger, item: ComposerMenuItem) {
  const before = text.slice(0, trigger.start)
  // Lệnh: bỏ cả phần còn lại của từ đang sửa dở.
  const rest = text.slice(caret)
  const after = trigger.kind === '/' ? rest.replace(/^\S*\s?/, '') : rest.replace(/^ /, '')
  const inserted = `${before}${item.insert} `
  return { text: inserted + after, caret: inserted.length }
}
