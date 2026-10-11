import type { InteractionWarning, PatientContext } from '@/api/contract'
import { containsVi, normalizeVi } from '@/lib/text'
import { NSAID_INGREDIENTS, type CartDrug } from './interaction-ingredients'

/**
 * Luật theo bối cảnh bệnh nhân (chống chỉ định + dị ứng).
 *
 * `patient` là DỮ LIỆU SỨC KHOẺ: hàm này thuần — chỉ đọc tham số, không ghi
 * store, không log, không lưu `patient`. Chuỗi dị ứng chỉ xuất hiện trong
 * cảnh báo trả về đúng client đã gửi nó, không đi đâu khác.
 */

const PREGNANCY_CONTRAINDICATED = ['ibuprofen', 'warfarin', 'atorvastatin', 'losartan']

const KB = 'knowledge_base' as const
const refOf = (ingredient: string) =>
  `Dược thư Quốc gia Việt Nam 2022, chuyên luận ${ingredient.charAt(0).toUpperCase()}${ingredient.slice(1)}`

function contraindication(
  { drug }: CartDrug,
  rule: string,
  ingredient: string,
  severity: InteractionWarning['severity'],
  description: string,
  recommendation: string
): InteractionWarning {
  return {
    id: `contra-${rule}-${drug.id}`,
    kind: 'contraindication',
    severity,
    drugIds: [drug.id],
    drugNames: [drug.name],
    ingredients: [ingredient],
    description,
    recommendation,
    reference: refOf(ingredient),
    source: KB,
  }
}

/** Chống chỉ định theo thai kỳ và tuổi. Chỉ chạy khi có `patient`. */
export function checkContraindications(
  cart: CartDrug[],
  patient: PatientContext
): InteractionWarning[] {
  const out: InteractionWarning[] = []
  const age = patient.ageYears

  for (const item of cart) {
    const { ingredients } = item

    if (patient.isPregnant) {
      const hit = ingredients.find((i) => PREGNANCY_CONTRAINDICATED.includes(i))
      if (hit) {
        out.push(
          contraindication(
            item, 'pregnancy', hit, 'major',
            `${item.drug.name} chứa ${hit}, chống chỉ định hoặc cần tránh ở phụ nữ có thai.`,
            'Không bán khi chưa có chỉ định của bác sĩ sản khoa. Hướng dẫn khách đi khám.'
          )
        )
      }
    }

    if (age !== undefined && age < 12 && ingredients.includes('aspirin')) {
      out.push(
        contraindication(
          item, 'aspirin-child', 'aspirin', 'major',
          `${item.drug.name} chứa aspirin: chống chỉ định ở trẻ dưới 12 tuổi do nguy cơ hội chứng Reye.`,
          'Không bán. Dùng paracetamol theo liều trẻ em nếu cần hạ sốt giảm đau.'
        )
      )
    }

    if (age !== undefined && age < 18 && ingredients.includes('codein')) {
      out.push(
        contraindication(
          item, 'codein-minor', 'codein', 'major',
          `${item.drug.name} chứa codein: chống chỉ định ở người dưới 18 tuổi do nguy cơ ức chế hô hấp.`,
          'Không bán. Hướng dẫn khách đi khám để được chỉ định thuốc ho phù hợp.'
        )
      )
    }

    if (age !== undefined && age >= 65) {
      const nsaid = ingredients.find((i) => NSAID_INGREDIENTS.includes(i))
      if (nsaid) {
        out.push(
          contraindication(
            item, 'nsaid-elderly', nsaid, 'moderate',
            `${item.drug.name} chứa ${nsaid} (NSAID): người từ 65 tuổi có nguy cơ cao hơn về xuất huyết tiêu hoá, suy thận và tim mạch.`,
            'Dùng liều thấp nhất, thời gian ngắn nhất; cân nhắc paracetamol. Theo dõi chức năng thận.'
          )
        )
      }
    }
  }
  return out
}

/**
 * Dị ứng khai theo NHÓM thuốc → hoạt chất thuộc nhóm. Khách thường nói "dị ứng
 * penicillin" chứ không nói "dị ứng amoxicillin"; khớp chuỗi thuần sẽ bỏ lọt.
 * Chỉ ghi quan hệ "thuộc nhóm", KHÔNG ghi dị ứng chéo giữa các nhóm (penicillin
 * ↔ cephalosporin) vì đó là đánh giá lâm sàng, không phải tra cứu.
 */
const ALLERGY_CLASSES: { names: string[]; label: string; members: string[] }[] = [
  { names: ['penicillin'], label: 'penicillin', members: ['amoxicillin', 'ampicillin'] },
  {
    names: ['nsaid', 'khang viem khong steroid'],
    label: 'NSAID',
    members: NSAID_INGREDIENTS,
  },
]

/** Dị ứng: chuỗi dị ứng khớp với hoạt chất (hoặc nhóm chứa hoạt chất) của thuốc trong giỏ → major. */
export function checkAllergies(cart: CartDrug[], patient: PatientContext): InteractionWarning[] {
  const out: InteractionWarning[] = []
  const allergies = (patient.allergies ?? []).map((a) => a.trim()).filter((a) => a.length > 0)

  for (const allergy of allergies) {
    const cls = ALLERGY_CLASSES.find((c) => c.names.some((n) => containsVi(allergy, n)))
    for (const { drug, ingredients } of cart) {
      // Chiều ngược (dị ứng 'dị ứng paracetamol' chứa hoạt chất) chỉ xét với tên đủ dài,
      // tránh 'b1' khớp nhầm trong 'vitamin b12'.
      const hit = ingredients.find(
        (i) =>
          containsVi(i, allergy) ||
          (i.length >= 5 && containsVi(allergy, i)) ||
          (cls?.members.includes(i) ?? false)
      )
      if (!hit) continue
      const viaClass = cls?.members.includes(hit) ? ` (thuộc nhóm ${cls.label})` : ''
      out.push({
        id: `allergy-${drug.id}-${normalizeVi(allergy)}`,
        kind: 'allergy',
        severity: 'major',
        drugIds: [drug.id],
        drugNames: [drug.name],
        ingredients: [hit],
        description: `Khách khai báo dị ứng với "${allergy}", trùng hoạt chất ${hit}${viaClass} trong ${drug.name}.`,
        recommendation:
          'Không bán thuốc này. Hỏi lại khách về phản ứng trước đây và đề xuất thuốc khác không chứa hoạt chất này.',
        reference: 'Thực hành tốt nhà thuốc (GPP): hỏi tiền sử dị ứng trước khi bán thuốc',
        source: KB,
      })
    }
  }
  return out
}
