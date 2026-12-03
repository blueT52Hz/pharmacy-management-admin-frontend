export const ASSISTANT_COMPOSER_ID = 'assistant-composer'

/** Trả focus về ô hỏi (vd sau khi thêm thuốc từ thẻ trong câu trả lời). */
export const focusAssistantComposer = () => document.getElementById(ASSISTANT_COMPOSER_ID)?.focus()
