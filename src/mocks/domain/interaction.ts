import type { Drug, InteractionWarning, PatientContext } from '@/api/contract'
import { pairKey } from '@/lib/active-ingredients'
import { store } from '@/mocks/store'
import { toCartDrugs, type CartDrug } from './interaction-ingredients'
import { checkAllergies, checkContraindications } from './interaction-patient-rules'

const KB = 'knowledge_base' as const

/** 'A', 'A và B', 'A, B và C'. */
const joinNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`

/**
 * 1. Trùng hoạt chất — tính TRỰC TIẾP, không qua KB cặp.
 *
 * Bán Paracetamol 500mg + Panadol Extra = quá liều paracetamol. Đây là lỗi
 * phổ biến nhất ở nhà thuốc, và KB cặp KHÔNG bắt được vì nó không phải
 * "tương tác" — cùng một hoạt chất không tương tác với chính nó.
 */
function checkDuplicateIngredients(cart: CartDrug[]): InteractionWarning[] {
  const byIngredient = new Map<string, Drug[]>()
  for (const { drug, ingredients } of cart) {
    for (const i of ingredients) byIngredient.set(i, [...(byIngredient.get(i) ?? []), drug])
  }

  const warnings: InteractionWarning[] = []
  for (const [ingredient, drugs] of byIngredient) {
    if (drugs.length < 2) continue
    warnings.push({
      id: `dup-${ingredient}`,
      kind: 'duplicate_ingredient',
      severity: 'major',
      drugIds: drugs.map((d) => d.id),
      drugNames: drugs.map((d) => d.name),
      ingredients: [ingredient],
      description: `Cả ${joinNames(drugs.map((d) => d.name))} đều chứa ${ingredient}. Dùng cùng lúc có thể gây quá liều.`,
      recommendation:
        'Chỉ bán một trong hai, hoặc hướng dẫn khách dùng cách nhau và không vượt liều tối đa trong ngày.',
      reference: 'Nguyên tắc tránh trùng lặp hoạt chất, Thực hành tốt nhà thuốc (GPP)',
      source: KB,
    })
  }
  return warnings
}

/** 2. Cặp KB (`drug_drug`): mọi cặp thuốc × mọi cặp hoạt chất giữa chúng. */
function checkKnowledgeBasePairs(cart: CartDrug[]): InteractionWarning[] {
  const kb = new Map(store.interactionPairs.map((p) => [pairKey(p.a, p.b), p]))
  const warnings: InteractionWarning[] = []
  const seen = new Set<string>()

  for (let x = 0; x < cart.length; x++) {
    for (let y = x + 1; y < cart.length; y++) {
      const dx = cart[x]
      const dy = cart[y]
      for (const a of dx.ingredients) {
        for (const b of dy.ingredients) {
          // Cùng hoạt chất → đã báo ở bước 1, không báo lần hai.
          if (a === b) continue
          const pair = kb.get(pairKey(a, b))
          if (!pair) continue
          const id = `${pair.id}-${dx.drug.id}-${dy.drug.id}`
          if (seen.has(id)) continue
          seen.add(id)
          warnings.push({
            id,
            kind: 'drug_drug',
            severity: pair.severity,
            drugIds: [dx.drug.id, dy.drug.id],
            drugNames: [dx.drug.name, dy.drug.name],
            ingredients: [a, b],
            description: pair.description,
            recommendation: pair.recommendation,
            reference: pair.reference,
            source: KB,
          })
        }
      }
    }
  }
  return warnings
}

/**
 * Kiểm tra tương tác cho một giỏ thuốc. Hàm thuần: KHÔNG ghi store, KHÔNG log.
 * `patient` là dữ liệu sức khoẻ — chỉ được đọc trong lời gọi này rồi bỏ.
 * Mọi warning có `source: 'knowledge_base'`; không có `ai_interpretation` ở đây.
 */
export function checkInteractions(
  drugIds: string[],
  patient?: PatientContext
): { warnings: InteractionWarning[]; blocking: boolean } {
  // Cùng một thuốc thêm hai dòng không phải "hai thuốc" — bỏ trùng theo id.
  const drugs = [...new Set(drugIds)]
    .map((id) => store.drugs.find((d) => d.id === id))
    .filter((d): d is Drug => d !== undefined)
  const cart = toCartDrugs(drugs)

  const warnings: InteractionWarning[] = [
    ...checkDuplicateIngredients(cart),
    ...checkKnowledgeBasePairs(cart),
    ...(patient ? checkContraindications(cart, patient) : []),
    ...(patient ? checkAllergies(cart, patient) : []),
  ]

  return { warnings, blocking: warnings.some((w) => w.severity === 'major') }
}
