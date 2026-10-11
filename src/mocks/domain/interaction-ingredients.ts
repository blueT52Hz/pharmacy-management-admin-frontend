import type { Drug } from '@/api/contract'
import { parseIngredients } from '@/lib/active-ingredients'
import { store } from '@/mocks/store'

/** Thuốc trong giỏ kèm danh sách hoạt chất đã chuẩn hoá. Khớp luôn chạy trên `ingredients`, không bao giờ trên `drug.name`. */
export interface CartDrug {
  drug: Drug
  ingredients: string[]
}

/**
 * Hoạt chất mà các luật (chống chỉ định, tuổi, trùng hoạt chất) tham chiếu
 * ngoài KB cặp. Thuộc nhóm NSAID: ibuprofen, diclofenac, naproxen, meloxicam, celecoxib.
 */
export const NSAID_INGREDIENTS = [
  'ibuprofen', 'diclofenac', 'naproxen', 'meloxicam', 'celecoxib',
]
const RULE_TERMS = [
  ...NSAID_INGREDIENTS, 'aspirin', 'codein', 'warfarin', 'atorvastatin', 'losartan',
  'paracetamol', 'amoxicillin',
]

/** Mọi hoạt chất "đã biết" — KB cặp + luật. Dùng để quy muối/dẫn xuất về hoạt chất gốc. */
function knownTerms(): string[] {
  const terms = new Set<string>(RULE_TERMS)
  for (const p of store.interactionPairs) {
    terms.add(p.a)
    terms.add(p.b)
  }
  // Dài trước: 'terpin hydrat' phải thắng nếu sau này có thêm 'terpin'.
  return [...terms].sort((x, y) => y.length - x.length)
}

/**
 * Quy dạng muối về hoạt chất gốc: 'losartan kali' → 'losartan'. Seed d-018 ghi
 * genericName 'Losartan kali' — nếu khớp nguyên văn thì cặp ibuprofen × losartan
 * và chống chỉ định thai kỳ im lặng biến mất. Chỉ quy khi phần đầu khớp nguyên
 * TỪ ('losartan ' + ...), không khớp tiền tố giữa từ.
 */
function canonicalIngredient(ingredient: string, terms: string[]): string {
  for (const t of terms) {
    if (ingredient === t || ingredient.startsWith(`${t} `)) return t
  }
  return ingredient
}

/** Tách theo dấu phẩy (parseIngredients) rồi quy về hoạt chất gốc, bỏ trùng trong cùng một thuốc. */
export function toCartDrugs(drugs: Drug[]): CartDrug[] {
  const terms = knownTerms()
  return drugs.map((drug) => ({
    drug,
    ingredients: [
      ...new Set(parseIngredients(drug.genericName).map((i) => canonicalIngredient(i, terms))),
    ],
  }))
}
