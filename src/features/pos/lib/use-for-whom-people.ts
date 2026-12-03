import { DEFAULT_FOR_WHOM, HEALTH_FOR_WHOM_MAX } from '@/api/contract'
import { useForWhomLabels } from '@/api/hooks/use-health-records'
import { useCartStore } from '@/stores/cart-store'
import { usePosHealthContext } from './use-pos-health-context'

const EMPTY: string[] = []
const MAX_PEOPLE = 10

/** Màu nhận diện từng người, theo thứ tự trong hoá đơn. */
const DOT_COLORS = [
  'bg-violet-600', 'bg-teal-600', 'bg-amber-500', 'bg-rose-600', 'bg-sky-600',
  'bg-lime-600', 'bg-fuchsia-600', 'bg-orange-600', 'bg-indigo-600', 'bg-emerald-600',
]

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Danh sách người "Mua cho" của hoá đơn đang mở: người đã thêm cộng với nhãn đang gắn trên các dòng.
 * Gợi ý lấy từ nhãn đã lưu của khách đang chọn ("Bản thân" khi chưa có).
 */
export function useForWhomPeople() {
  const declared = useCartStore((s) => s.forWhomChips) ?? EMPTY
  const lines = useCartStore((s) => s.lines)
  const patch = useCartStore((s) => s.patch)
  const updateLine = useCartStore((s) => s.updateLine)
  const { customerId, lookupPhone } = usePosHealthContext()
  const { data: labels } = useForWhomLabels(customerId, lookupPhone)

  const people: string[] = []
  for (const name of [...declared, ...lines.map((l) => l.forWhom?.trim())]) {
    if (name && !people.some((p) => same(p, name))) people.push(name)
  }
  const full = people.length >= MAX_PEOPLE
  const suggestions = (labels && labels.length > 0 ? labels : [DEFAULT_FOR_WHOM]).filter(
    (l) => !people.some((p) => same(p, l))
  )

  return {
    people,
    suggestions: full ? EMPTY : suggestions,
    full,
    colorOf: (name: string) => DOT_COLORS[Math.max(0, people.findIndex((p) => same(p, name))) % DOT_COLORS.length],
    /** Thêm người vào hoá đơn (trùng tên thì dùng người cũ); trả tên để gán cho dòng, undefined nếu không thêm được. */
    add: (raw: string): string | undefined => {
      const name = raw.trim().slice(0, HEALTH_FOR_WHOM_MAX)
      if (!name) return undefined
      const existing = people.find((p) => same(p, name))
      if (existing) return existing
      if (full) return undefined
      patch({ forWhomChips: [...people, name] })
      return name
    },
    /** Bỏ người khỏi hoá đơn: các dòng đang gán về "Chưa gán". */
    remove: (name: string) => {
      const rest = people.filter((p) => !same(p, name))
      patch({ forWhomChips: rest.length > 0 ? rest : undefined })
      lines.forEach((l, i) => { if (l.forWhom && same(l.forWhom.trim(), name)) updateLine(i, { forWhom: undefined }) })
    },
  }
}
