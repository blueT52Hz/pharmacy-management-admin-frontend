import {
  CAPABILITY_ANSWER,
  SAMPLE_DOSE_ANSWER,
  SAMPLE_FOLLOW_UP_ANSWER,
  type MockAnswer,
} from '../api/assistant-mock-answers'
import { KNOWLEDGE_REPLY, RECOMMEND_QUESTION, RECOMMEND_REPLY } from '../api/assistant-mock-stream'
import { parseVietnameseQuery } from '@/mocks/domain/nlu'
import type { AssistantMessage, Conversation } from './chat-history-store'

const HOUR = 60 * 60 * 1000

/** Hội thoại mẫu để màn lịch sử có dữ liệu. Chỉ gồm câu tìm thuốc và câu trả lời "dữ liệu mẫu". */
export function sampleConversations(ownerId: string): Conversation[] {
  const now = Date.now()
  const build = (key: string, question: string, age: number, answer: Partial<AssistantMessage>): Conversation => {
    const id = `sample-${key}-${ownerId}`
    return {
      id,
      ownerId,
      source: 'mock',
      title: question,
      updatedAt: now - age,
      messages: [
        { id: `${id}-q`, role: 'user', content: question },
        { id: `${id}-a`, role: 'assistant', content: '', status: 'done', ...answer },
      ],
    }
  }
  const search = (key: string, question: string, age: number) => {
    const { filters, interpretation } = parseVietnameseQuery(question, [])
    return build(key, question, age, { content: interpretation, drugFilters: filters })
  }

  /** Hội thoại hỏi đáp thông thường, có thể nhiều lượt. */
  const talk = (key: string, age: number, answers: MockAnswer[]): Conversation => {
    const id = `sample-${key}-${ownerId}`
    return {
      id,
      ownerId,
      source: 'mock',
      title: answers[0].question,
      updatedAt: now - age,
      messages: answers.flatMap((a, i): AssistantMessage[] => [
        { id: `${id}-q${i}`, role: 'user', content: a.question },
        { id: `${id}-a${i}`, role: 'assistant', content: a.content, sources: a.sources, status: 'done' },
      ]),
    }
  }

  return [
    talk('dose', 15 * 60 * 1000, [SAMPLE_DOSE_ANSWER, SAMPLE_FOLLOW_UP_ANSWER]),
    talk('capability', 30 * 60 * 1000, [CAPABILITY_ANSWER]),
    build('recommend', RECOMMEND_QUESTION, 5 * 60 * 1000, {
      content: RECOMMEND_REPLY,
      drugFilters: { inStockOnly: true },
      recommended: true,
    }),
    search('syrup', 'thuốc dạng siro còn hàng', HOUR),
    build('knowledge', 'Liều dùng paracetamol cho người lớn?', 26 * HOUR, { content: KNOWLEDGE_REPLY }),
    search('cheap', 'thuốc dạng viên còn hàng dưới 50 nghìn', 5 * 24 * HOUR),
  ]
}
