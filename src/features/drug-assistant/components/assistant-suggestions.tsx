import { useMemo } from 'react'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useCartStore } from '@/stores/cart-store'

const MAX_CART_DRUGS = 2
const MAX_SUGGESTIONS = 6

/** Câu hỏi soạn sẵn theo thuốc đang có trong giỏ — tình huống hay gặp nhất khi tư vấn tại quầy. */
function useCartQuestions(): string[] {
  const lines = useCartStore((s) => s.lines)
  const { drugById } = useDrugCatalog()

  return useMemo(() => {
    const names = [...new Set(lines.map((l) => drugById.get(l.drugId)?.name).filter((n): n is string => !!n))]
    const picked = names.slice(0, MAX_CART_DRUGS)
    const questions = picked.flatMap((name) => [`Chống chỉ định của ${name}?`, `Liều dùng ${name} cho người lớn?`])
    if (picked.length === 2) questions.unshift(`${picked[0]} và ${picked[1]} có tương tác với nhau không?`)
    return questions
  }, [lines, drugById])
}

interface Props {
  /** Câu gợi ý từ `/assistant/info` (pipeline tự chọn theo dữ liệu nó có). */
  serverSuggestions: string[]
  onPick: (question: string) => void
  disabled: boolean
}

export function AssistantSuggestions({ serverSuggestions, onPick, disabled }: Props) {
  const cartQuestions = useCartQuestions()
  const items = [...new Set([...cartQuestions, ...serverSuggestions])].slice(0, MAX_SUGGESTIONS)
  if (!items.length) return null

  return (
    <div className='flex flex-col gap-1.5'>
      {items.map((q) => (
        <button
          key={q}
          type='button'
          disabled={disabled}
          onClick={() => onPick(q)}
          className='hover:bg-accent rounded-lg border px-3 py-1.5 text-start text-xs transition-colors disabled:opacity-50'
        >
          {q}
        </button>
      ))}
    </div>
  )
}
